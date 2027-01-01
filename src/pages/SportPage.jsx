import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useListings } from '../lib/listings'
import { sportSeo } from '../lib/seo'
import Seo from '../components/Seo'
import { SPORTS, CATEGORIES, slugify, sportPath, sportLabel } from '../lib/catalog'
import SiteNav from '../components/SiteNav'
import ResourceCard from '../components/ResourceCard'
import ErrorState from '../components/ErrorState'

// A page for each sport, and each category within it, that search engines can
// find. Only sports and categories with something to buy are linked to.
export default function SportPage() {
  const { sport: sportSlug, category: categorySlug } = useParams()
  const sport = SPORTS.find(s => slugify(s) === sportSlug)
  const category = categorySlug && CATEGORIES.find(c => slugify(c) === categorySlug)
  const { listings, failed, retry } = useListings()
  useEffect(() => { window.scrollTo(0, 0) }, [sportSlug, categorySlug])

  const known = sport && (!categorySlug || category)
  const inSport = (listings || []).filter(l => l.sport === sport)
  const shown = known ? inSport.filter(l => !category || l.category === category) : []
  const categories = CATEGORIES.filter(c => inSport.some(l => l.category === c))
  const otherSports = SPORTS.filter(s => s !== sport && (listings || []).some(l => l.sport === s))
  const name = sport ? sportLabel(sport) : ''
  const seo = known && sportSeo(sport, category, shown)
  const heading = known ? seo.heading : 'Page Not Found'
  const intro = known ? seo.description : ''
  const empty = listings && shown.length === 0

  return (
    <div className="page-body cream-page">
      {known ? <Seo page={{ ...seo, noindex: !!empty }} /> : <Helmet>
        <title>Page Not Found | Coaches Pay Coaches</title>
        <meta name="robots" content="noindex" />
      </Helmet>}
      <SiteNav active="marketplace" />

      <div className="dash-header">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link to="/marketplace">All resources</Link>
          {known && category && <><span aria-hidden="true">/</span><Link to={sportPath(sport)}>{name}</Link></>}
        </nav>
        <h1>{heading.split(' ').slice(0, -1).join(' ')} <em>{heading.split(' ').at(-1)}</em></h1>
        {!empty && <p>{intro}</p>}
      </div>

      <div className="dash-body">
        {categories.length > 1 && known && (
          <div className="pill-row" style={{ marginBottom: '1.75rem' }}>
            <Link className="sport-choice" aria-current={!category ? 'page' : undefined} to={sportPath(sport)}>All {name}</Link>
            {categories.map(c => <Link key={c} className="sport-choice" aria-current={category === c ? 'page' : undefined} to={sportPath(sport, c)}>{c}</Link>)}
          </div>
        )}

        {failed ? <ErrorState message="We couldn't load these resources right now." onRetry={retry} />
          : !listings ? <p className="muted">Loading...</p>
          : shown.length > 0 ? (<>
            <h2 className="sr-only">Resources</h2>
            <div className="rgrid" role="group" aria-label="Resources" style={{ marginTop: 0 }}>
              {shown.map(l => <ResourceCard key={l.id} listing={l} />)}
            </div>
          </>) : (
            <p style={{ color: 'var(--navy)', fontSize: '1.05rem' }}>
              {known ? `Nobody has posted ${heading.toLowerCase()} yet.` : 'That page does not exist.'} <Link className="text-link" to="/marketplace">Browse everything</Link>.
            </p>
          )}

        {known && listings && (
          <div className="ask-strip">
            <div>
              <strong>Can't find what you need?</strong>
              <span>Say what you're looking for and coaches can answer.</span>
            </div>
            <Link className="btn btn-green" to={'/requests?new=1&sport=' + encodeURIComponent(sport)}>Post a Request</Link>
          </div>
        )}

        {otherSports.length > 0 && (
          <div style={{ marginTop: '2.5rem' }}>
            <h2 className="shelf-title" style={{ marginBottom: '14px' }}>Other sports</h2>
            <div className="pill-row">
              {otherSports.map(s => <Link key={s} className="sport-choice" to={sportPath(s)}>{s}</Link>)}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
