import { Helmet } from 'react-helmet-async'
import { SITE, DEFAULT_IMAGE } from '../lib/seo'

// Tells search engines and link previews about this page. `page` comes from
// lib/seo.js. The page's address (canonical) is set by PageChange.
export default function Seo({ page }) {
  const share = page.shareTitle || page.title
  const image = page.image || DEFAULT_IMAGE
  return (
    <Helmet>
      <title>{page.title}</title>
      <meta name="description" content={page.description} />
      <meta property="og:title" content={share} />
      <meta property="og:description" content={page.description} />
      <meta property="og:image" content={image} />
      <meta property="og:url" content={SITE + page.path} />
      <meta name="twitter:title" content={share} />
      <meta name="twitter:description" content={page.description} />
      <meta name="twitter:image" content={image} />
      {page.noindex && <meta name="robots" content="noindex" />}
      {page.data && <script type="application/ld+json">{JSON.stringify(page.data).replace(/</g, '\\u003c')}</script>}
    </Helmet>
  )
}
