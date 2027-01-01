import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { COACHES_SELECT } from '../lib/queries'
import { peek, remember } from '../lib/cache'
import Cover from '../components/Cover'
import Avatar from '../components/Avatar'
import { whileOpen } from '../lib/polling'
import { useListings, sellerStats } from '../lib/listings'
import { RatingLine } from '../components/SellerCard'
import Seo from '../components/Seo'
import { coachesSeo } from '../lib/seo'
import PageTop from '../components/PageTop'
import CoachBadge from '../components/CoachBadge'
import { founderOf } from '../lib/founders'
import SiteNav from '../components/SiteNav'
import ErrorState from '../components/ErrorState'
import { coachPath } from '../lib/handle'

const SPORTS = ['All', 'Basketball', 'Soccer', 'Football', 'Baseball', 'Softball', 'Hockey', 'Volleyball', 'Lacrosse', 'Tennis', 'Track & Field', 'Swimming', 'Wrestling', 'Golf', 'Gymnastics', 'Cheerleading', 'Dance', 'Cross Country', 'Rugby', 'Field Hockey', 'Water Polo', 'Bowling', 'Cycling', 'Rowing', 'Fencing', 'Skiing', 'Snowboarding', 'Martial Arts', 'Boxing', 'Multi-Sport', 'Other']

function CoachCard({ coach, all }) {
  const count = coach.listings.length
  const covers = (all || []).filter(l => l.seller_id === coach.id).slice(0, 3)
  return (
    <article className="cpc-card coach-card">
      <div className="coach-card-top">
        <Avatar url={coach.avatar_url} name={coach.full_name} size={68} radius={999} />
        <div>
          <h2><Link to={coachPath(coach)}>{coach.full_name}</Link></h2>
          <p><CoachBadge coach={coach} /><RatingLine stats={sellerStats(all, coach.id)} /></p>
          <small>{coach.sports.slice(0, 3).join(', ')}</small>
        </div>
      </div>
      {(coach.tagline || coach.bio) && <p className="coach-card-bio">{coach.tagline || coach.bio}</p>}
      {covers.length > 0 && <div className="coach-card-covers" aria-hidden="true">{covers.map(l => <Cover key={l.id} listing={l} />)}</div>}
      <span className="coach-card-more">See {count === 1 ? 'their resource' : `all ${count} resources`}</span>
    </article>
  )
}

export default function Coaches() {
  const { user } = useAuth()
  const { listings: all } = useListings()
  const [coaches, setCoaches] = useState(() => peek('coaches') || [])
  const [loading, setLoading] = useState(() => !peek('coaches'))
  const [search, setSearch] = useState('')
  const [sport, setSport] = useState('All')
  const [showFollowing, setShowFollowing] = useState(false)
  const [followingIds, setFollowingIds] = useState([])
  const [visibleCount, setVisibleCount] = useState(24)
  const [fetchError, setFetchError] = useState(false)

  useEffect(() => {
    fetchCoaches()
    return whileOpen(fetchCoaches, 60000) // new coaches show up on a page left open
  }, [])
  useEffect(() => { setVisibleCount(24) }, [search, sport, showFollowing])

  async function fetchCoaches() {
    setFetchError(false)
    // Listings and follower counts come along in the same request
    const [{ data: sellers, error }, { data: followingData }] = await Promise.all([
      supabase
        .from('profiles')
        .select(COACHES_SELECT)
        .in('role', ['seller', 'both'])
        .order('created_at', { ascending: false }),
      user ? supabase.from('followers').select('following_id').eq('follower_id', user.id) : { data: [] },
    ])

    if (error || !sellers) { setLoading(false); setFetchError(!peek('coaches')); return }

    const coachesWithStats = sellers.map(({ followers, listings: all, ...seller }) => {
      // Paid listings only count once the seller can take payments
      const listings = (all || []).filter(l => l.price === 0 || seller.stripe_charges_enabled)
      return { ...seller, listings, sports: [...new Set(listings.map(l => l.sport))], followerCount: followers?.[0]?.count || 0 }
    })

    // Coaches with something to offer first, otherwise newest first
    coachesWithStats.sort((a, b) => (b.listings.length > 0) - (a.listings.length > 0))
    setCoaches(coachesWithStats)
    remember('coaches', coachesWithStats, { keep: true })

    setFollowingIds((followingData || []).map(f => f.following_id))
    setLoading(false)
  }

  let filtered = coaches
  if (showFollowing) filtered = filtered.filter(c => followingIds.includes(c.id))
  if (search) filtered = filtered.filter(c =>
    c.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    c.handle?.includes(search.toLowerCase().trim()) ||
    c.bio?.toLowerCase().includes(search.toLowerCase())
  )
  if (sport !== 'All') filtered = filtered.filter(c => c.sports.includes(sport))

  // Coaches with something to open get a full card. The rest are listed below.
  const active = filtered.filter(c => c.listings.length > 0)
  const joined = filtered.filter(c => !c.listings.length && !founderOf(c, c.listings))

  return (
    <div className="page-body cream-page">
      <Seo page={coachesSeo()} />

      <SiteNav active="coaches" />

      <PageTop title={<>Meet the <em className="mark-swipe">coaches</em></>} text="Real coaches sharing what works for their teams." search={search} onSearch={setSearch} label="Search coaches" placeholder="Search by name" />

      <div style={{ padding: '2rem 5%' }}>

        <div className="browse-filters">
          <div className="page-pills" role="group" aria-label="Sport">
            {SPORTS.filter(s => s === 'All' || s === sport || coaches.some(c => c.sports.includes(s))).map(s => <button key={s} type="button" aria-pressed={sport === s} onClick={() => setSport(s)}>{s === 'All' ? 'All sports' : s}</button>)}
            {user && <button type="button" aria-pressed={showFollowing} onClick={() => setShowFollowing(!showFollowing)}>Coaches I follow</button>}
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading coaches...</p>
        ) : fetchError ? (
          <ErrorState message="We couldn't load coaches right now." onRetry={fetchCoaches} />
        ) : filtered.length === 0 ? (
          <div className="cpc-card" style={{ padding: '3rem', textAlign: 'center' }}>
            <p className="muted" style={{ fontSize: '1.1rem' }}>
              {showFollowing ? 'You are not following anyone yet.' : 'No coaches found.'}
            </p>
            {showFollowing && (
              <button className="btn btn-green" style={{ marginTop: '1rem' }} onClick={() => setShowFollowing(false)}>
                Browse All Coaches
              </button>
            )}
          </div>
        ) : (
          <div>
            {active.some(c => c.verified) && <p className="badge-note"><strong>✓ Verified</strong> means we've talked with the coach ourselves.</p>}
            {active.length > 0 && <div className="coach-grid">{active.slice(0, visibleCount).map(coach => <CoachCard key={coach.id} coach={coach} all={all} />)}</div>}
            {joined.length > 0 && (
              <section className="just-joined">
                <h2 className="shelf-title">{active.length ? 'Just joined' : 'Coaches'}</h2>
                <div>
                  {joined.map(coach => (
                    <Link key={coach.id} to={coachPath(coach)}><Avatar url={coach.avatar_url} name={coach.full_name} size={44} radius={12} /><span><strong>{coach.full_name}</strong>{coach.verified && <small>✓ Verified</small>}</span></Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {!loading && !fetchError && (
          <div className="ask-strip">
            <div>
              <strong>Not sure who to ask?</strong>
              <span>Post what you need, and any coach can answer.</span>
            </div>
            <Link className="btn btn-green" to="/requests">Ask Every Coach</Link>
          </div>
        )}

        {active.length > visibleCount && (
          <div style={{ textAlign: 'center', marginTop: '2rem' }}>
            <button className="btn btn-ghost-dark" onClick={() => setVisibleCount(c => c + 24)}>
              Load More ({active.length - visibleCount} more)
            </button>
          </div>
        )}
      </div>
    </div>
  )
}