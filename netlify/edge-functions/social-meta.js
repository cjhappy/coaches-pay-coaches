// Gives search engines and link-preview bots a finished page.
//
// The site is drawn in the browser, so the file the server sends is nearly
// empty: no listing, no coach, no links. Many bots never run the site's code,
// and Google only gets to it later. So for bots only, this fills in the same
// title, description, words and links a person sees on that page. People get
// the normal site, untouched.
//
// Keep the words here the same as the page itself. Showing search engines
// something different from what people see is against Google's rules.
import { factsOf } from '../../src/lib/highlights.js'
import { FAQ } from '../../src/lib/faq.js'
import {
  SITE, DEFAULT_IMAGE, homeSeo, browseSeo, coachesSeo, foundingSeo, aboutSeo, requestsSeo, feedSeo, sportSeo, listingSeo, coachSeo, bundleSeo,
  forSale, priceLabel, coachPage, kindOf, slugify, sportPath, sportLabel,
} from '../../src/lib/seo.js'

const BOTS = /bot|crawl|spider|facebookexternalhit|whatsapp|pinterest|embedly|quora link preview|w3c_validator|google-inspectiontool|google-extended|bingpreview|chatgpt-user|perplexity|claude-user|duckduckgo|applebot/i
const LISTING = 'id,title,description,sport,category,price,thumbnail_url,seller_id,created_at,profiles(full_name,handle,stripe_charges_enabled)'
const UUID = /^[0-9a-f-]{36}$/i
const MISSING = { missing: true }

export default async (request, context) => {
  if (!BOTS.test(request.headers.get('user-agent') || '')) return // people get the site as usual

  const url = new URL(request.url)
  let page
  try {
    page = await findPage(url.pathname.replace(/\/+$/, '') || '/')
  } catch (err) {
    // Never tell a search engine a page is gone because a lookup failed
    console.error('social-meta:', err.message)
    return
  }
  if (!page) return
  if (page.moved) return Response.redirect(SITE + page.moved, 301)

  const response = await context.next()
  if (!(response.headers.get('content-type') || '').includes('text/html')) return response
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.delete('etag')
  headers.set('cache-control', 'no-store') // a person must never be handed a bot's copy
  return new Response(fill(await response.text(), page), { status: page.missing ? 404 : response.status, headers })
}

async function findPage(path) {
  const [, first, second, third] = path.split('/')
  if (path === '/') {
    const listings = await sellable()
    return { ...homeSeo(), body: homeBody(listings) }
  }
  if (path === '/marketplace') {
    const listings = await sellable()
    return { ...browseSeo(listings), body: `<h1>Browse Resources</h1><p>New to coaching? Find a practice plan, drill or playbook made by a real coach.</p>${sportLinks(listings)}${cards(listings)}` }
  }
  if (path === '/coaches') {
    const coaches = await ask('profiles?role=in.(seller,both)&select=id,handle,full_name,bio&order=created_at.desc&limit=200')
    return { ...coachesSeo(), body: `<h1>Meet the Coaches</h1><ul>${coaches.map(c => `<li>${link(coachPage(c), c.full_name)}${c.bio ? `<p>${esc(c.bio)}</p>` : ''}</li>`).join('')}</ul>` }
  }
  if (path === '/original') {
    const coaches = await ask('profiles?founding_number=not.is.null&select=id,handle,full_name,founding_number&order=founding_number')
    return { ...foundingSeo(), body: `<h1>Original Coaches</h1><p>Be one of the first 50 coaches to post on Coaches Pay Coaches, and you're an Original Coach for good.</p><h2>Who's in</h2><ul>${coaches.map(c => `<li>No. ${c.founding_number} ${link(coachPage(c), c.full_name)}</li>`).join('')}</ul>` }
  }
  if (path === '/about') return { ...aboutSeo(), body: `<h1>About us</h1><p>A place for youth coaches to get plans that work, from coaches who've run them.</p><h2>What selling costs</h2><p>It's free to join and free to post. When something sells, we keep 12% plus $0.99.</p>${FAQ.map(g => `<h2>${esc(g.group)}</h2>${g.items.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}`).join('')}` }
  if (path === '/feed') return { ...feedSeo(), body: '<h1>Coaching Community Feed</h1>' }
  if (path === '/requests') return { ...requestsSeo(), body: "<h1>Resource Requests</h1><p>Coaches post what they need. Other coaches answer with a resource that fits.</p>" }
  if (first === 'resources') return sportPage(await sellable(), second, third)

  if (first === 'listing') {
    const [l] = UUID.test(second) ? await ask(`listings?id=eq.${second}&select=${LISTING},file_name,highlights,previews,reviews(rating,review,created_at,profiles!reviews_buyer_id_fkey(full_name))`) : []
    if (!l) return MISSING
    const more = (await sellable()).filter(o => o.sport === l.sport && o.id !== l.id).slice(0, 3)
    return {
      ...listingSeo(l, l.reviews),
      body: `<nav>${link('/marketplace', 'All resources')} / ${l.sport ? link(sportPath(l.sport), sportLabel(l.sport)) : ''}</nav><h1>${esc(l.title)}</h1><p>${esc(kindOf(l.sport, l.category))}. ${priceLabel(l.price)}</p>
<p>Posted by ${link(coachPage({ id: l.seller_id, handle: l.profiles?.handle }), l.profiles?.full_name || 'Coach')}</p>${l.thumbnail_url ? `<img src="${esc(l.thumbnail_url)}" alt="${esc(l.title)}">` : ''}
${factsOf(l).length > 1 ? `<h2>Highlights</h2><ul>${factsOf(l).map(f => `<li>${esc(f[1])}: ${esc(f[2])}</li>`).join('')}</ul>` : ''}<h2>About this resource</h2>${paragraphs(l.description)}${l.reviews?.length ? `<h2>Reviews</h2>${l.reviews.map(r => `<p>${esc(r.profiles?.full_name || 'Coach')}, ${r.rating} out of 5. ${esc(r.review || '')}</p>`).join('')}` : ''}${more.length ? `<h2>More ${esc(l.sport)} Resources</h2>${cards(more)}` : ''}`,
    }
  }
  if (first === 'coach') return UUID.test(second) ? coachBody(await ask(`profiles?id=eq.${second}&select=${COACH}`)) : MISSING
  if (first === 'bundle') {
    const [b] = UUID.test(second) ? await ask(`bundles?id=eq.${second}&select=id,title,description,price`) : []
    return b ? { ...bundleSeo(b), body: `<h1>${esc(b.title)}</h1><p>${priceLabel(b.price)}</p>${paragraphs(b.description)}` } : MISSING
  }
  if (first && !second && /^[a-z0-9-]{3,30}$/i.test(first)) {
    const handle = first.toLowerCase()
    const rows = await ask(`profiles?handle=eq.${handle}&select=${COACH}`)
    if (rows.length) return coachBody(rows)
    const [old] = await ask(`rpc/find_coach?p_handle=${handle}`) // an address they used before
    return old?.handle ? { moved: '/' + old.handle } : MISSING
  }
  return null
}

const COACH = 'id,handle,full_name,bio,avatar_url,website_url,instagram_url,twitter_url,stripe_charges_enabled,listings(id,title,description,sport,category,price)'
function coachBody([c]) {
  if (!c) return MISSING
  const listings = (c.listings || []).filter(l => forSale({ ...l, profiles: c }))
  return { ...coachSeo(c, listings), body: `<h1>${esc(c.full_name)}</h1>${paragraphs(c.bio)}${listings.length ? `<h2>Resources</h2>${cards(listings)}` : ''}` }
}

function sportPage(all, sportSlug, categorySlug) {
  const inSport = all.filter(l => slugify(l.sport) === sportSlug)
  const shown = inSport.filter(l => !categorySlug || slugify(l.category) === categorySlug)
  if (!shown.length) return MISSING
  const sport = shown[0].sport
  const seo = sportSeo(sport, categorySlug && shown[0].category, shown)
  const categories = [...new Set(inSport.map(l => l.category).filter(Boolean))]
  return {
    ...seo,
    body: `<nav>${link('/marketplace', 'All resources')}</nav><h1>${esc(seo.heading)}</h1><p>${esc(seo.description)}</p><p>${link(sportPath(sport), `All ${sportLabel(sport)}`)} ${categories.map(c => link(sportPath(sport, c), c)).join(' ')}</p>${cards(shown)}<h2>Other sports</h2>${sportLinks(all.filter(l => l.sport !== sport))}`,
  }
}

// Listings a visitor can actually get, newest first
const sellable = async () => (await ask(`listings?select=${LISTING}&order=created_at.desc&limit=1000`)).filter(forSale)

const homeBody = listings => `<h1>Coaches Pay Coaches</h1><p>Learn. Share. Earn.</p>
<p>Coaching a youth team? Walk in with a plan. No experience needed. Get practice plans, drills and playbooks made by real coaches, or share yours and get paid.</p>
${listings.length ? `<h2>Browse by Sport</h2>${sportLinks(listings)}` : ''}
<h2>Why We Started</h2><p>Coaches spend countless hours building practice plans, drawing up drills, and developing systems that shape young athletes and most of it never leaves a notebook.</p>
<p>We built Coaches Pay Coaches so that knowledge doesn't stay stuck in one program. Share what you've built, learn from what other coaches have figured out and get paid when someone finds your work useful.</p>
${cards(listings.slice(0, 6))}`

const esc = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const link = (path, text) => `<a href="${esc(path)}">${esc(text)}</a>`
const paragraphs = text => (text || '').split(/\n+/).filter(p => p.trim()).map(p => `<p>${esc(p)}</p>`).join('')
const sportLinks = listings => `<p>${[...new Set(listings.map(l => l.sport).filter(Boolean))].map(s => link(sportPath(s), s)).join(' ')}</p>`
const cards = listings => `<ul>${listings.slice(0, 100).map(l => `<li>${link('/listing/' + l.id, l.title)} ${esc(l.sport)}, ${esc(l.category)}. ${priceLabel(l.price)}${l.profiles?.full_name ? ' by ' + esc(l.profiles.full_name) : ''}</li>`).join('')}</ul>`
const NAV = `<nav>${[['/', 'Coaches Pay Coaches'], ['/marketplace', 'Browse'], ['/coaches', 'Coaches'], ['/requests', 'Requests'], ['/feed', 'Feed']].map(p => link(...p)).join(' ')}</nav>`

async function ask(query) {
  const [base, key] = [Deno.env.get('VITE_SUPABASE_URL'), Deno.env.get('VITE_SUPABASE_ANON_KEY')]
  const res = await fetch(`${base}/rest/v1/${query}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  if (!res.ok) throw new Error(`${query.split('?')[0]} lookup failed: ${res.status}`)
  return res.json()
}

function fill(html, page) {
  if (page.missing) page = { title: 'Page Not Found | Coaches Pay Coaches', description: '', noindex: true, body: `<h1>We couldn't find that page</h1><p>${link('/marketplace', 'Browse everything')}</p>` }
  const share = page.shareTitle || page.title
  const image = page.image || DEFAULT_IMAGE
  const set = (attr, value) => { html = html.replace(new RegExp(`(<meta ${attr} content=")[^"]*(")`), (_, a, b) => a + esc(value) + b) }
  html = html.replace(/<title[^>]*>.*?<\/title>/s, () => `<title>${esc(page.title)}</title>`)
  set('name="description"', page.description)
  for (const [kind, attr] of [['og', 'property'], ['twitter', 'name']]) {
    set(`${attr}="${kind}:title"`, share)
    set(`${attr}="${kind}:description"`, page.description)
    set(`${attr}="${kind}:image"`, image)
    if (page.path) set(`${attr}="${kind}:url"`, SITE + page.path)
  }
  // Those sizes only describe the standard picture
  if (image !== DEFAULT_IMAGE) html = html.replace(/\s*<meta property="og:image:(width|height)"[^>]*>/g, '')
  const head = (page.path && !page.noindex ? `<link rel="canonical" href="${esc(SITE + page.path)}" />` : '')
    + (page.noindex ? '<meta name="robots" content="noindex" data-rh="true" />' : '')
    + (page.data ? `<script type="application/ld+json" data-rh="true">${JSON.stringify(page.data).replace(/</g, '\\u003c')}</script>` : '')
  return html.replace('</head>', () => head + '\n</head>').replace('<div id="root"></div>', () => `<div id="root">${NAV}<main>${page.body || ''}</main></div>`)
}
