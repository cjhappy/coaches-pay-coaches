// What search engines and link previews are told about each page. The site
// (components/Seo.jsx) and the server (netlify/edge-functions/social-meta.js)
// both use this file, so they always say the same thing.
import { sportLabel, sportPath, slugify } from './catalog.js'
import { FAQ } from './faq.js'

export const SITE = 'https://coachespaycoaches.org'
export const DEFAULT_IMAGE = SITE + '/og-image.png'
const NAME = 'Coaches Pay Coaches'

const listWords = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1)
const branded = title => `${title} | ${NAME}`

// One line, cut at a whole word, the length search engines show
export function shorten(text, max = 155) {
  const line = (text || '').replace(/\s+/g, ' ').trim()
  if (line.length <= max) return line
  const cut = line.slice(0, max - 1)
  return cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : max - 1).replace(/[\s,;:.–—-]+$/, '') + '…'
}

export const forSale = l => Number(l.price) === 0 || !!l.profiles?.stripe_charges_enabled
export const priceLabel = price => Number(price) === 0 ? 'Free' : '$' + Number(price).toFixed(2)
export const coachPage = c => c.handle ? '/' + c.handle : '/coach/' + c.id

// "Basketball Practice Plans". "Other" means nothing in a heading.
export function kindOf(sport, category) {
  const name = sportLabel(sport)
  return !category ? `${name} Coaching Resources` : category === 'Other' ? `More ${name} Resources` : `${name} ${category}`
}

const crumbs = (...steps) => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
})
const graph = (...items) => ({ '@context': 'https://schema.org', '@graph': items })
const itemList = listings => ({
  '@type': 'ItemList',
  itemListElement: listings.slice(0, 50).map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: l.title, url: SITE + '/listing/' + l.id })),
})

export const homeSeo = () => ({
  path: '/',
  title: `${NAME} | Practice Plans for Youth Coaches`,
  description: 'New to coaching? Get practice plans, drills and playbooks for your youth team, made by real coaches. Or share yours and get paid.',
  data: graph(
    { '@type': 'Organization', '@id': SITE + '/#org', name: NAME, url: SITE + '/', logo: SITE + '/icon-512.png', description: 'A marketplace where youth coaches get practice plans, drills and playbooks made by other coaches.' },
    { '@type': 'WebSite', '@id': SITE + '/#site', name: NAME, alternateName: ['CoachesPayCoaches', 'coachespaycoaches.org'], url: SITE + '/', publisher: { '@id': SITE + '/#org' } },
  ),
})

export const browseSeo = (listings = []) => ({
  path: '/marketplace',
  title: branded('Youth Practice Plans, Drills & Playbooks'),
  description: 'Browse practice plans, drills and playbooks for youth and school teams, made by real coaches. Free and paid downloads.',
  data: listings.length ? graph({ '@type': 'CollectionPage', name: 'Browse coaching resources', url: SITE + '/marketplace', mainEntity: itemList(listings) }) : null,
})

export const coachesSeo = () => ({
  path: '/coaches',
  title: branded('Meet the Coaches Sharing Their Playbooks'),
  description: 'Meet the coaches behind the practice plans, drills and playbooks on Coaches Pay Coaches. See what they made and follow their work.',
})

export const foundingSeo = () => ({
  path: '/founding',
  title: branded('Founding Coaches'),
  description: 'The first 100 coaches to post a practice plan, drill or playbook become Founding Coaches for good. See who is in and take a spot.',
})

export const aboutSeo = () => ({
  path: '/about',
  title: branded('About Us, Fees and Common Questions'),
  description: 'What Coaches Pay Coaches is, who runs it, what selling costs (12% plus $0.99, free to post), and answers for new youth coaches.',
  data: graph({ '@type': 'FAQPage', url: SITE + '/about', mainEntity: FAQ.flatMap(g => g.items).map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) }),
})

export const requestsSeo = request => ({
  path: '/requests' + (request ? '/' + request.id : ''),
  title: branded(request ? shorten(request.title, 60) : 'Ask Coaches for a Practice Plan or Drill'),
  description: "Can't find the practice plan or drill you need? Post a request, and other coaches answer with a resource that fits.",
})

export const feedSeo = () => ({
  path: '/feed',
  title: branded('Coaching Community Feed'),
  description: 'See what coaches are sharing: new resources, ideas and conversations from the Coaches Pay Coaches community.',
})

// `listings` are the ones shown on the page
export function sportSeo(sport, category, listings = []) {
  const heading = kindOf(sport, category)
  const kinds = [...new Set(listings.map(l => l.category).filter(c => c && c !== 'Other'))].slice(0, 3).map(c => c.toLowerCase())
  const what = category || !kinds.length ? heading : `${sportLabel(sport)} ${listWords(kinds)}`
  const free = listings.filter(l => Number(l.price) === 0).length
  return {
    path: sportPath(sport, category),
    heading,
    title: branded(heading),
    description: `${what} made by real coaches, ready to download and use with your team.${free ? ` ${free} free to download.` : ''}`,
    noindex: listings.length === 0,
    data: graph(
      { '@type': 'CollectionPage', name: heading, url: SITE + sportPath(sport, category), mainEntity: itemList(listings) },
      crumbs(['All resources', '/marketplace'], [sportLabel(sport), sportPath(sport)], ...(category ? [[category, sportPath(sport, category)]] : [])),
    ),
  }
}

export function listingSeo(l, reviews = []) {
  const kind = kindOf(l.sport, l.category)
  const path = '/listing/' + l.id
  const long = `${l.title} | ${kind}`
  const available = forSale(l)
  const rated = reviews.filter(r => r.rating)
  return {
    path,
    title: long.length <= 62 ? long : branded(l.title),
    shareTitle: l.title,
    description: shorten(l.description) || `${kind} by ${l.profiles?.full_name || 'a coach'}. ${priceLabel(l.price)} on Coaches Pay Coaches.`,
    image: l.thumbnail_url || DEFAULT_IMAGE,
    noindex: !available,
    data: !available ? null : graph(
      {
        '@type': 'Product',
        name: l.title,
        description: shorten(l.description, 4500) || kind,
        image: [l.thumbnail_url || DEFAULT_IMAGE, ...(l.previews || [])],
        category: kind,
        url: SITE + path,
        offers: {
          '@type': 'Offer', url: SITE + path, price: Number(l.price).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock',
          ...(l.profiles?.full_name && { seller: { '@type': 'Person', name: l.profiles.full_name } }),
        },
        ...(rated.length && {
          aggregateRating: { '@type': 'AggregateRating', ratingValue: (rated.reduce((sum, r) => sum + r.rating, 0) / rated.length).toFixed(1), reviewCount: rated.length },
          review: rated.slice(0, 5).map(r => ({
            '@type': 'Review', reviewRating: { '@type': 'Rating', ratingValue: r.rating }, author: { '@type': 'Person', name: r.profiles?.full_name || 'Coach' },
            ...(r.review && { reviewBody: r.review }), ...(r.created_at && { datePublished: r.created_at.slice(0, 10) }),
          })),
        }),
      },
      crumbs(['All resources', '/marketplace'], ...(l.sport ? [[sportLabel(l.sport), sportPath(l.sport)]] : []), [l.title, path]),
    ),
  }
}

export function coachSeo(c, listings = []) {
  const sports = [...new Set(listings.map(l => l.sport).filter(s => s && s !== 'Other'))]
  const links = [c.website_url, c.instagram_url, c.twitter_url].filter(u => /^https?:\/\//i.test(u || ''))
  const path = coachPage(c)
  return {
    path,
    title: branded(sports.length ? `${c.full_name}, ${sports[0]} Coach Resources` : c.full_name),
    shareTitle: c.full_name,
    description: shorten(c.bio) || `${sports.length ? listWords(sports.slice(0, 3)) + ' resources' : 'Coaching resources'} from ${c.full_name} on Coaches Pay Coaches.`,
    image: c.avatar_url || DEFAULT_IMAGE,
    // An empty profile gives a searcher nothing yet
    noindex: listings.length === 0 && (c.bio || '').trim().length < 40,
    data: graph({
      '@type': 'ProfilePage', url: SITE + path,
      mainEntity: { '@type': 'Person', name: c.full_name, url: SITE + path, ...(c.bio && { description: shorten(c.bio, 500) }), ...(c.avatar_url && { image: c.avatar_url }), ...(links.length && { sameAs: links }) },
    }),
  }
}

export function bundleSeo(b) {
  return {
    path: '/bundle/' + b.id,
    title: branded(b.title),
    shareTitle: b.title,
    description: shorten(b.description) || `A bundle of coaching resources for ${priceLabel(b.price)}.`,
  }
}

export { slugify, sportPath, sportLabel }
