const { createClient } = require('@supabase/supabase-js')

const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

const SITE_URL = process.env.SITE_URL || 'https://coachespaycoaches.org'

// The old public/sitemap.xml only listed static pages — every listing and
// coach profile (the pages people actually search Google for, like "3v3
// blueprint basketball") was invisible to search engines. This generates
// the sitemap live from the database on every request instead.
//
// Netlify caches this response at the edge per its Cache-Control header,
// so it's not hit on every crawl — just refreshed periodically.
// Must match slugify in src/lib/catalog.js
const slugify = name => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

exports.handler = async () => {
  const staticUrls = [
    { loc: '/', changefreq: 'weekly', priority: '1.0' },
    { loc: '/marketplace', changefreq: 'daily', priority: '0.9' },
    { loc: '/coaches', changefreq: 'daily', priority: '0.8' },
    { loc: '/founding', changefreq: 'daily', priority: '0.7' },
    { loc: '/about', changefreq: 'monthly', priority: '0.6' },
    { loc: '/requests', changefreq: 'daily', priority: '0.7' },
    { loc: '/feed', changefreq: 'daily', priority: '0.7' },
    { loc: '/terms', changefreq: 'yearly', priority: '0.3' },
    { loc: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { loc: '/refunds', changefreq: 'yearly', priority: '0.3' },
  ]

  let listingUrls = []
  let coachUrls = []
  let sportUrls = []

  try {
    const { data: listings } = await supabaseAdmin
      .from('listings')
      .select('id, seller_id, sport, category, updated_at, created_at, price, profiles(stripe_charges_enabled)')
      .order('created_at', { ascending: false })
      .limit(5000)

    const visible = (listings || []).filter(l => l.price === 0 || l.profiles?.stripe_charges_enabled)
    const sportPages = new Set(visible.filter(l => l.sport).flatMap(l => [slugify(l.sport), l.category && `${slugify(l.sport)}/${slugify(l.category)}`].filter(Boolean)))
    sportUrls = [...sportPages].sort().map(page => ({ loc: `/resources/${page}`, changefreq: 'weekly', priority: page.includes('/') ? '0.7' : '0.8' }))

    listingUrls = visible.map(l => ({
      loc: `/listing/${l.id}`,
      lastmod: (l.updated_at || l.created_at)?.slice(0, 10),
      changefreq: 'weekly',
      priority: '0.7',
    }))

    const { data: coaches } = await supabaseAdmin
      .from('profiles')
      .select('id, handle, bio')
      .or('role.eq.seller,role.eq.both')
      .limit(5000)

    // Profiles with nothing on them yet are left out. Must match coachSeo in src/lib/seo.js
    const withListings = new Set(visible.map(l => l.seller_id))
    coachUrls = (coaches || []).filter(c => withListings.has(c.id) || (c.bio || '').trim().length >= 40).map(c => ({
      loc: c.handle ? `/${c.handle}` : `/coach/${c.id}`,
      changefreq: 'weekly',
      priority: '0.5',
    }))
  } catch (err) {
    console.error('Sitemap generation failed to fetch listings/coaches:', err.message)
    // Fall through and still serve the static pages rather than a 500 —
    // a partial sitemap beats no sitemap.
  }

  const allUrls = [...staticUrls, ...sportUrls, ...listingUrls, ...coachUrls]

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map(u => `  <url>
    <loc>${SITE_URL}${u.loc}</loc>
${u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : ''}    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=3600',
    },
    body: xml,
  }
}
