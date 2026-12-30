import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { supabase } from '../lib/supabase'
import { getReadySellerIds, buyableFilter } from '../lib/buyable'
import { SPORTS, CATEGORIES, slugify, sportPath, sportLabel } from '../lib/catalog'
import SiteNav from '../components/SiteNav'
import ResourceCard, { CARD_FIELDS } from '../components/ResourceCard'
import ErrorState from '../components/ErrorState'

const listWords = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1)

// A page for each sport, and each category within it, that search engines can
// find. Only sports and categories with something to buy are linked to.
export default function SportPage() {
  const { sport: sportSlug, category: categorySlug } = useParams()
  const sport = SPORTS.find(s => slugify(s) === sportSlug)
  const category = categorySlug && CATEGORIES.find(c => slugify(c) === categorySlug)
  const [listings, setListings] = useState(null)
  const [failed, setFailed] = useState(false)

  async function load() {
    setFailed(false)
    setListings(null)
    try {
      const { data, error } = await supabase.from('listings').select(CARD_FIELDS)
        .or(buyableFilter(await getReadySellerIds())).order('created_at', { ascending: false }).limit(1000)
      if (error) throw error
      setListings(data)
    } catch {
      setFailed(true)
    }
  }
  useEffect(() => { load() }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [sportSlug, categorySlug])

  const known = sport && (!categorySlug || category)
  const inSport = (listings || []).filter(l => l.sport === sport)
  const shown = known ? inSport.filter(l => !category || l.category === category) : []
  const categories = CATEGORIES.filter(c => inSport.some(l => l.category === c))
  const otherSports = SPORTS.filter(s => s !== sport && (listings || []).some(l => l.sport === s))
  const name = sport ? sportLabel(sport) : ''
  const heading = !known ? 'Page Not Found' : category ? (category === 'Other' ? `More ${name} Resources` : `${name} ${category}`) : `${name} Coaching Resources`
  const kinds = categories.filter(c => c !== 'Other').slice(0, 3).map(c => c.toLowerCase())
  const intro = !known ? '' : category
    ? `${heading} made by coaches, ready to download and use with your team.`
    : `${kinds.length ? listWords(kinds).replace(/^./, c => c.toUpperCase()) : 'Resources'} made by coaches, ready to download and use with your team.`
  const empty = listings && shown.length === 0
  const url = 'https://coachespaycoaches.org' + (known ? sportPath(sport, category) : '/marketplace')

  return (
    <div className="page-body cream-page">
      <Helmet>
        <title>{heading} — Coaches Pay Coaches</title>
        {intro && <meta name="description" content={intro} />}
        <meta property="og:title" content={heading + ' — Coaches Pay Coaches'} />
        <meta property="og:url" content={url} />
        {(empty || !known) && <meta name="robots" content="noindex" />}
      </Helmet>
      <SiteNav active="marketplace" />

      <div className="dash-header">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link to="/marketplace">All resources</Link>
          {known && category && <><span aria-hidden="true">/</span><Link to={sportPath(sport)}>{name}</Link></>}
        </nav>
        <h1>{heading}</h1>
        {!empty && <p>{intro}</p>}
      </div>

      <div className="dash-body">
        {categories.length > 1 && known && (
          <div className="pill-row" style={{ marginBottom: '1.75rem' }}>
            <Link className="sport-choice" aria-current={!category ? 'page' : undefined} to={sportPath(sport)}>All {name}</Link>
            {categories.map(c => <Link key={c} className="sport-choice" aria-current={category === c ? 'page' : undefined} to={sportPath(sport, c)}>{c}</Link>)}
          </div>
        )}

        {failed ? <ErrorState message="We couldn't load these resources right now." onRetry={load} />
          : !listings ? <p className="muted">Loading...</p>
          : shown.length > 0 ? (
            <div className="resource-grid" style={{ marginTop: 0 }}>
              {shown.map(l => <ResourceCard key={l.id} listing={l} />)}
            </div>
          ) : (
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
