import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useListings } from '../lib/listings'
import { Helmet } from 'react-helmet-async'
import SiteNav from '../components/SiteNav'
import { ListingPlaceholder } from '../components/BrandMarks'
import ErrorState from '../components/ErrorState'
import SaveButton from '../components/SaveButton'
import RecentlyViewed from '../components/RecentlyViewed'
import BundleShelf from '../components/BundleShelf'
import { ListingBadges, BuyerCount } from '../components/ListingBadges'
import { getSport } from '../lib/visitor'
import { SPORTS as ALL_SPORTS, CATEGORIES as ALL_CATEGORIES } from '../lib/catalog'
import Avatar from '../components/Avatar'

const SPORTS = ['All', ...ALL_SPORTS]
const CATEGORIES = ['All', ...ALL_CATEGORIES]
const PAGE_SIZE = 24
const byDate = (a, b) => new Date(b.created_at) - new Date(a.created_at)
const ORDER = {
  newest: byDate,
  oldest: (a, b) => byDate(b, a),
  'price-low': (a, b) => a.price - b.price || byDate(a, b),
  'price-high': (a, b) => b.price - a.price || byDate(a, b),
}

export default function Marketplace() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { listings: all, failed: fetchError, retry } = useListings()
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [searchParams] = useSearchParams()
  const sportParam = searchParams.get('sport')
  const [sport, setSport] = useState(SPORTS.includes(sportParam) ? sportParam : 'All')
  const [category, setCategory] = useState('All')
  const searchParam = searchParams.get('search') || ''
  const [search, setSearch] = useState(searchParam)
  const [sort, setSort] = useState('newest')
  const [showFollowing, setShowFollowing] = useState(false)
  const [followingIds, setFollowingIds] = useState(user ? null : []) // null = not loaded yet

  // Only offer sports and categories that have a listing. The current pick
  // always stays, so a filter never disappears while it's selected.
  const mySport = getSport()
  const sportOptions = SPORTS
    .filter(s => s === 'All' || s === sport || all?.some(l => l.sport === s))
    .sort((a, b) => (b === 'All') - (a === 'All') || (b === mySport) - (a === mySport))
  const categoryOptions = CATEGORIES.filter(c => c === 'All' || c === category || all?.some(l => l.category === c))

  useEffect(() => {
    if (user) {
      supabase.from('followers').select('following_id').eq('follower_id', user.id)
        .then(({ data }) => setFollowingIds((data || []).map(f => f.following_id)))
    }
  }, [user])

  // Any filter or sort change starts from the top again
  useEffect(() => { setVisible(PAGE_SIZE) }, [sport, category, search, sort, showFollowing])

  const term = search.trim().toLowerCase().replace(/\s+/g, ' ')
  const loading = !all || (showFollowing && followingIds === null)
  const results = loading ? [] : all.filter(l =>
    (sport === 'All' || l.sport === sport) &&
    (category === 'All' || l.category === category) &&
    (!term || l.title?.toLowerCase().includes(term) || l.description?.toLowerCase().includes(term)) &&
    (!showFollowing || followingIds.includes(l.seller_id))
  ).sort(ORDER[sort])
  const listings = results.slice(0, visible)
  const totalCount = results.length

  return (
    <div className="page-body cream-page">
      <Helmet>
  <title>Browse Resources — Coaches Pay Coaches</title>
  <meta name="description" content="Browse coaching materials from real coaches — practice plans, drills, playbooks, season plans and more across every sport." />
  <meta property="og:title" content="Browse Resources — Coaches Pay Coaches" />
  <meta property="og:url" content="https://coachespaycoaches.org/marketplace" />
</Helmet>
      <SiteNav active="marketplace" />

      <div style={{ background: 'var(--navy)', padding: '3rem 5% 2.5rem' }}>
        <div className="section-label" style={{ color: 'var(--yellow)' }}>Marketplace</div>
        <h1 className="section-title" style={{ color: 'var(--white)' }}>Browse <em>Resources</em></h1>
        <p style={{ color: 'var(--off)', opacity: .85, maxWidth: '520px', lineHeight: 1.7, marginBottom: '1.5rem' }}>
          Coaching materials from real coaches across every sport.
        </p>
        <div style={{ position: 'relative', maxWidth: '480px' }}>
          <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }}>🔍</span>
          <input
            className="form-input"
            style={{ paddingLeft: '2.5rem', background: 'var(--navy-light)', borderColor: 'var(--border)', color: 'var(--white)' }}
            placeholder="Search resources..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div style={{ padding: '2rem 5%' }}>

        {!search && sport === 'All' && category === 'All' && <RecentlyViewed style={{ marginBottom: '2rem' }} />}

        {!search && category === 'All' && <BundleShelf title="Bundles" sport={sport === 'All' ? null : sport} style={{ marginBottom: '2rem' }} />}

        {/* Filter bar */}
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label className="form-label">Sport</label>
            <select className="form-input" value={sport} onChange={e => setSport(e.target.value)}>
              {sportOptions.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label className="form-label">Category</label>
            <select className="form-input" value={category} onChange={e => setCategory(e.target.value)}>
              {categoryOptions.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: '140px' }}>
            <label className="form-label">Sort By</label>
            <select className="form-input" value={sort} onChange={e => setSort(e.target.value)}>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
            </select>
          </div>
          {user && (
            <button
              onClick={() => setShowFollowing(!showFollowing)}
              style={{
                padding: '10px 18px', borderRadius: '8px', border: '1.5px solid',
                borderColor: showFollowing ? 'var(--navy)' : 'var(--border-on-cream)',
                background: showFollowing ? 'var(--yellow)' : 'transparent',
                color: 'var(--navy)',
                fontSize: '.85rem', fontWeight: 600, cursor: 'pointer',
                fontFamily: 'var(--font-sub)', textTransform: 'uppercase',
                letterSpacing: '.05em', transition: 'all .2s', whiteSpace: 'nowrap'
              }}
            >
              {showFollowing ? '✓ Following' : 'Following'}
            </button>
          )}
          <div className="muted" style={{ fontSize: '.85rem', paddingBottom: '0.1rem' }}>
            {loading || fetchError ? '' : `${totalCount} result${totalCount !== 1 ? 's' : ''}`}
          </div>
        </div>

        {/* Sport pills */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '2rem' }}>
          {sportOptions.map(s => (
            <button
              key={s}
              onClick={() => setSport(s)}
              style={{
                padding: '6px 14px', borderRadius: '100px', border: '1.5px solid',
                borderColor: sport === s ? 'var(--navy)' : 'var(--border-on-cream)',
                background: sport === s ? 'var(--yellow)' : 'transparent',
                color: 'var(--navy)',
                fontSize: '.8rem', fontWeight: 600, cursor: 'pointer', transition: 'all .2s',
                fontFamily: 'var(--font-sub)', textTransform: 'uppercase', letterSpacing: '.05em'
              }}
            >{s}</button>
          ))}
        </div>

        {/* Results */}
        {fetchError ? (
          <ErrorState message="We couldn't load the marketplace right now." onRetry={retry} />
        ) : loading ? (
          <p className="muted">Loading...</p>
        ) : listings.length === 0 ? (
          <div className="cpc-card" style={{ padding: '3rem', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
            <img src="/cpc-badge.svg" alt="" style={{ position: 'absolute', top: '50%', left: '50%', width: '140px', height: '140px', transform: 'translate(-50%, -50%)', opacity: 0.05, pointerEvents: 'none' }} />
            {showFollowing ? (
              <>
                <p className="muted" style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>
                  No listings from coaches you follow yet.
                </p>
                <button className="btn btn-green" onClick={() => navigate('/coaches')}>
                  Discover Coaches →
                </button>
              </>
            ) : (
              <>
                <p className="muted" style={{ fontSize: '1.1rem', marginBottom: '1.25rem' }}>No resources found. Change your filters, or ask coaches for it.</p>
                <Link className="btn btn-green" style={{ position: 'relative' }} to={'/requests?new=1' + (search.trim() ? '&title=' + encodeURIComponent(search.trim()) : '') + (sport !== 'All' ? '&sport=' + encodeURIComponent(sport) : '')}>Post a Request</Link>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="dash-grid">
              {listings.map(listing => (
                <ListingCard key={listing.id} listing={listing} navigate={navigate} />
              ))}
            </div>
            {listings.length < totalCount && (
              <div style={{ textAlign: 'center', marginTop: '2rem' }}>
                <button className="btn btn-ghost-dark" onClick={() => setVisible(v => v + PAGE_SIZE)}>
                  {`Load More (${totalCount - listings.length} more)`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function ListingCard({ listing, navigate }) {
  return (
    <div className="cpc-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <ListingBadges listing={listing} style={{ position: 'absolute', top: '1.75rem', left: '1.75rem' }} />
      <div style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', zIndex: 2 }}>
        <SaveButton listingId={listing.id} size="small" />
      </div>
      {listing.thumbnail_url ? (
        <img src={listing.thumbnail_url} alt={listing.title} style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '8px', marginBottom: '1rem' }} loading="lazy" decoding="async" />
      ) : (
        <ListingPlaceholder height={140} style={{ marginBottom: '1rem' }} />
      )}
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
          <span className="tag">{listing.sport}</span>
          <span className="tag">{listing.category}</span>
        </div>
        <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.05rem', textTransform: 'uppercase', marginBottom: '6px', lineHeight: 1.2, color: 'var(--navy)' }}>
          {listing.title}
        </div>
        <BuyerCount listing={listing} style={{ marginBottom: '6px' }} />
        <p className="muted" style={{ fontSize: '.85rem', lineHeight: 1.6, marginBottom: '10px', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {listing.description}
        </p>
        {listing.reviewCount > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <div style={{ display: 'flex', gap: '1px' }}>
              {[1,2,3,4,5].map(star => (
                <span key={star} style={{ fontSize: '13px', color: star <= Math.round(listing.avgRating) ? '#c8860a' : 'var(--border-on-cream)' }}>★</span>
              ))}
            </div>
            <span className="muted" style={{ fontSize: '.75rem' }}>
              {listing.avgRating.toFixed(1)} ({listing.reviewCount})
            </span>
          </div>
        )}
        {listing.profiles?.full_name && (
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', cursor: 'pointer' }}
            onClick={(e) => { e.stopPropagation(); navigate('/coach/' + listing.seller_id) }}
          >
            <Avatar url={listing.profiles.avatar_url} name={listing.profiles.full_name} size={24} radius={6} />
            <span style={{ color: 'var(--navy)', fontSize: '.8rem', fontWeight: 700, textDecoration: 'underline' }}>
              {listing.profiles.full_name}
            </span>
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-on-cream)' }}>
        <div style={{ color: 'var(--navy)', background: 'var(--yellow)', padding: '2px 10px', borderRadius: '5px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.1rem' }}>
          {listing.price === 0 ? 'FREE' : '$' + Number(listing.price).toFixed(2)}
        </div>
        <button className="btn btn-green" style={{ padding: '8px 18px', fontSize: '13px' }} onClick={() => navigate('/listing/' + listing.id)}>
          View
        </button>
      </div>
    </div>
  )
}
