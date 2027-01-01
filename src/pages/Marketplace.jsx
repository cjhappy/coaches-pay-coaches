import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useListings } from '../lib/listings'
import Seo from '../components/Seo'
import { browseSeo } from '../lib/seo'
import SiteNav from '../components/SiteNav'
import PageTop from '../components/PageTop'
import ResourceCard from '../components/ResourceCard'
import { useBestSellers, featuredOrder } from '../lib/ranking'
import ErrorState from '../components/ErrorState'
import RecentlyViewed from '../components/RecentlyViewed'
import BundleShelf from '../components/BundleShelf'
import { forYouth } from '../lib/youth'
import YouthAsk from '../components/YouthAsk'
import { getSport } from '../lib/visitor'
import { SPORTS as ALL_SPORTS, CATEGORIES as ALL_CATEGORIES } from '../lib/catalog'

const SPORTS = ['All', ...ALL_SPORTS]
const CATEGORIES = ['All', ...ALL_CATEGORIES]
const PAGE_SIZE = 24
const byDate = (a, b) => new Date(b.created_at) - new Date(a.created_at)
const ORDER = {
  newest: byDate,
  'price-low': (a, b) => a.price - b.price || byDate(a, b),
  'price-high': (a, b) => b.price - a.price || byDate(a, b),
}

export default function Marketplace() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { listings: all, failed: fetchError, retry } = useListings()
  const best = useBestSellers()
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [searchParams] = useSearchParams()
  const sportParam = searchParams.get('sport')
  const [sport, setSport] = useState(SPORTS.includes(sportParam) ? sportParam : 'All')
  const [category, setCategory] = useState('All')
  const [youth, setYouth] = useState(searchParams.get('for') === 'youth')
  const searchParam = searchParams.get('search') || ''
  const [search, setSearch] = useState(searchParam)
  const [sort, setSort] = useState('featured')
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
  useEffect(() => { setVisible(PAGE_SIZE) }, [sport, category, search, sort, showFollowing, youth])

  const term = search.trim().toLowerCase().replace(/\s+/g, ' ')
  const loading = !all || (showFollowing && followingIds === null)
  const ordered = useMemo(() => all && (sort === 'featured' ? featuredOrder(all, best) : [...all].sort(ORDER[sort])), [all, best, sort])
  const results = loading ? [] : ordered.filter(l =>
    (sport === 'All' || l.sport === sport) &&
    (category === 'All' || l.category === category) &&
    (!youth || forYouth(l)) &&
    (!term || l.title?.toLowerCase().includes(term) || l.description?.toLowerCase().includes(term)) &&
    (!showFollowing || followingIds.includes(l.seller_id))
  )
  const listings = results.slice(0, visible)
  const totalCount = results.length

  return (
    <div className="page-body cream-page">
      <Seo page={browseSeo(all)} />
      <SiteNav active="marketplace" />

      <PageTop title={<>Browse <em className="mark-swipe">resources</em></>} text="New to coaching? Find a practice plan, drill or playbook made by a real coach." search={search} onSearch={setSearch} label="Search resources" placeholder="Try youth basketball or warm-up" />

      <div className="browse-body">

        {!search && !youth && category === 'All' && <BundleShelf title="Bundles" sport={sport === 'All' ? null : sport} style={{ marginBottom: '2rem' }} />}

        <div className="browse-filters">
          <div className="page-pills" role="group" aria-label="Show">
            <button type="button" className="youth-pill" aria-pressed={youth} onClick={() => setYouth(!youth)}>Youth teams</button>
            {sportOptions.map(s => <button key={s} type="button" aria-pressed={sport === s} onClick={() => setSport(s)}>{s === 'All' ? 'All sports' : s}</button>)}
            {user && <button type="button" aria-pressed={showFollowing} onClick={() => setShowFollowing(!showFollowing)}>Coaches I follow</button>}
          </div>
          <div className="browse-picks">
            <select aria-label="Category" className="form-input" value={category} onChange={e => setCategory(e.target.value)}>
              {categoryOptions.map(c => <option key={c} value={c}>{c === 'All' ? 'All types' : c}</option>)}
            </select>
            <select aria-label="Sort by" className="form-input" value={sort} onChange={e => setSort(e.target.value)}>
              <option value="featured">Featured first</option>
              <option value="newest">Newest first</option>
              <option value="price-low">Lowest price</option>
              <option value="price-high">Highest price</option>
            </select>
          </div>
        </div>
        {!loading && !fetchError && results.length > 0 && <p className="browse-count" role="status">{totalCount} {totalCount === 1 ? 'resource' : 'resources'}</p>}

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
                  Discover Coaches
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
            <h2 className="sr-only">Results</h2>
            <div className="rgrid">
              {listings.map(listing => (
                <ResourceCard key={listing.id} listing={listing} save />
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

        {youth && !loading && !fetchError && results.length > 0 && <YouthAsk sport={sport === 'All' ? '' : sport} />}

        {!search && !youth && sport === 'All' && category === 'All' && <RecentlyViewed style={{ marginTop: '3rem' }} />}
      </div>
    </div>
  )
}
