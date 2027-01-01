import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { COACH_SELECT } from '../lib/queries'
import { peek, remember } from '../lib/cache'
import StarRating from '../components/StarRating'
import Avatar from '../components/Avatar'
import Seo from '../components/Seo'
import { coachSeo, forSale } from '../lib/seo'
import MessageButton from '../components/MessageButton'
import SiteNav from '../components/SiteNav'
import ResourceCard from '../components/ResourceCard'
import ShareButton from '../components/ShareButton'
import CoachBadge, { BadgeNote } from '../components/CoachBadge'
import { founderOf } from '../lib/founders'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import BundleShelf from '../components/BundleShelf'
import { notify } from '../lib/notify'
import { authPath } from '../lib/authPath'
import { coachPath, coachUrl, handleLabel, webLink } from '../lib/handle'

// Lifted out of the component so the header stats (follower count, avg
// rating) and the reviews section below can share one fetch instead of
// each running their own query.
function CoachReviews({ reviews }) {
  const avgRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0

  return (
    <div className="dash-body" id="reviews" style={{ borderTop: '1px solid var(--border-on-cream)', paddingTop: '2rem', scrollMarginTop: '80px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <h2 className="coach-heading">Reviews</h2>
        {reviews.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <StarRating rating={Math.round(avgRating)} size={16} />
            <span className="muted" style={{ fontSize: '.875rem' }}>{avgRating.toFixed(1)}</span>
          </div>
        )}
      </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {reviews.map(review => (
            <div key={review.id} className="cpc-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '.875rem', color: 'var(--yellow)' }}>
                    {review.profiles?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'}
                  </div>
                  <div>
                    <span style={{ color: 'var(--navy)', fontSize: '.9rem', fontWeight: 700 }}>{review.profiles?.full_name}</span>
                    {review.listings?.title && <div className="muted" style={{ fontSize: '.875rem' }}>on {review.listings.title}</div>}
                  </div>
                </div>
                <span className="muted" style={{ fontSize: '.875rem' }}>{new Date(review.created_at).toLocaleDateString()}</span>
              </div>
              <StarRating rating={review.rating} size={16} />
              {review.review && <p className="muted" style={{ fontSize: '.88rem', lineHeight: 1.6, marginTop: '8px' }}>{review.review}</p>}
            </div>
          ))}
        </div>
    </div>
  )
}

const newestFirst = (a, b) => new Date(b.created_at) - new Date(a.created_at)

// `first` is the coach's information when the page around this already has it
export default function CoachProfile({ coachId, first }) {
  const params = useParams()
  const id = coachId || params.id
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [coach, setCoach] = useState(null)
  const [allListings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [followerCount, setFollowerCount] = useState(0)
  const [followingCount, setFollowingCount] = useState(0)
  const [isFollowing, setIsFollowing] = useState(false)
  const [followLoading, setFollowLoading] = useState(false)
  const [fetchError, setFetchError] = useState(false)
  const [reviews, setReviews] = useState([])
  const latest = useRef(0)
  const [sportFilter, setSportFilter] = useState('all')

  useEffect(() => {
    // What's already known shows at once, then the latest replaces it
    const known = first || peek('coach:' + id)
    setLoading(!known)
    setIsFollowing(false)
    setSportFilter('all')
    if (known) show(known)
    if (!first) fetchCoach()
    if (!user) return
    let current = true
    setFollowLoading(true)
    supabase.from('followers').select('id').eq('follower_id', user.id).eq('following_id', id).maybeSingle().then(({ data }) => {
      if (!current) return
      setIsFollowing(!!data)
      setFollowLoading(false)
    })
    return () => { current = false }
  }, [id])
  useEffect(() => { if (first) show(first) }, [first])

  function show(row) {
    const { listings, followers, following, reviews, ...profile } = row || {}
    setCoach(row ? profile : null)
    setListings([...(listings || [])].sort(newestFirst))
    setReviews([...(reviews || [])].sort(newestFirst))
    setFollowerCount(followers?.[0]?.count || 0)
    setFollowingCount(following?.[0]?.count || 0)
    if (row) remember('coach:' + row.id, row)
  }

  // Only the coach sees their own paid listings before Stripe is ready
  const listings = allListings.filter(l => l.price === 0 || coach?.stripe_charges_enabled || user?.id === id)

  // Show the short address even when they came by the long one, for people
  // who copy it from the address bar, and give search engines just that one
  useEffect(() => {
    if (!coach) return
    const path = coachPath(coach)
    if (coach.handle && window.location.pathname === '/coach/' + coach.id) window.history.replaceState(window.history.state, '', path + window.location.search)
    const link = document.querySelector('link[rel="canonical"]')
    if (link) link.href = coachUrl(coach)
  }, [coach])

  async function fetchCoach() {
    // A slower answer for a coach they've already left is ignored
    const request = ++latest.current
    setFetchError(false)
    const { data, error } = await supabase.from('profiles').select(COACH_SELECT).eq('id', id).maybeSingle()
    if (request !== latest.current) return
    // 22P02 is an address that isn't a real coach id
    if (error && error.code !== '22P02') { setLoading(false); setFetchError(!peek('coach:' + id)); return }
    show(data)
    setLoading(false)
  }

  async function handleFollow() {
    if (!user) { navigate(authPath()); return }
    setFollowLoading(true)
    if (isFollowing) {
      await supabase.from('followers').delete().eq('follower_id', user.id).eq('following_id', id)
      setIsFollowing(false)
      setFollowerCount(prev => Math.max(0, prev - 1))
    } else {
      await supabase.from('followers').insert({ follower_id: user.id, following_id: id })
      setIsFollowing(true)
      setFollowerCount(prev => prev + 1)
      notify({ userId: id, type: 'follow', actorId: user.id, actorName: profile?.full_name })
    }
    setFollowLoading(false)
  }

  if (loading) return <div className="page-body cream-page" style={{ padding: '4rem 5%' }}><span className="muted">Loading...</span></div>
  if (fetchError) return (
    <div className="page-body cream-page">
      <SiteNav active="coaches" />
      <div style={{ padding: '4rem 5%' }}>
        <ErrorState message="We couldn't load this coach's profile right now." onRetry={fetchCoach} />
      </div>
    </div>
  )
  if (!coach) return (
    <div className="page-body cream-page">
      <SiteNav active="coaches" />
      <p style={{ padding: '4rem 5%', color: 'var(--navy)' }}>We couldn't find that coach. <Link className="text-link" to="/coaches">See all coaches</Link>.</p>
    </div>
  )

  const sports = [...new Set(listings.map(l => l.sport))]
  const shareUrl = coachUrl(coach)
  const socials = [['Instagram', coach.instagram_url], ['X / Twitter', coach.twitter_url], ['Website', coach.website_url]].map(([label, text]) => [label, webLink(text)]).filter(([, href]) => href)
  const isOwnProfile = user?.id === coach.id
  const founder = founderOf(coach, listings)
  const avgRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0
  const featuredIds = coach.featured_listing_ids || []
  const sortedListings = featuredIds.length > 0
    ? [...listings].sort((a, b) => {
        const aIdx = featuredIds.indexOf(a.id)
        const bIdx = featuredIds.indexOf(b.id)
        if (aIdx === -1 && bIdx === -1) return 0
        if (aIdx === -1) return 1
        if (bIdx === -1) return -1
        return aIdx - bIdx
      })
    : listings
  const visibleListings = sportFilter === 'all' ? sortedListings : sortedListings.filter(l => l.sport === sportFilter)

  return (
    <div className="page-body cream-page">
      <Seo page={coachSeo(coach, listings.filter(l => forSale({ ...l, profiles: coach })))} />

      <SiteNav active="coaches" />

      <header className={'coach-hero' + (coach.banner_url ? ' has-photo' : '')} style={coach.banner_url
        ? { backgroundImage: `linear-gradient(rgba(13,50,71,.72), rgba(13,50,71,.86)), url(${coach.banner_url})` }
        : { backgroundColor: coach.banner_color || undefined }}>
        <button type="button" className="coach-back" onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/coaches')}>‹ Back</button>
        <img className="coach-play" src="/marks/play.svg" alt="" aria-hidden="true" />

        <div className="coach-top">
          <div className="coach-photo">
            <Avatar url={coach.avatar_url} name={coach.full_name} size={132} radius={999} />
            <img src="/marks/ring.svg" alt="" aria-hidden="true" />
          </div>
          <div className="coach-name">
            <h1 className={coach.full_name?.split(/[\s-]+/).some(w => w.length > 9) ? 'long' : undefined}>{coach.full_name}</h1>
            <p className="coach-trust">
              <CoachBadge coach={coach} />
              {reviews.length > 0 && <a href="#reviews"><b aria-hidden="true">★</b> {avgRating.toFixed(1)} ({reviews.length} review{reviews.length === 1 ? '' : 's'})</a>}
            </p>
          </div>
        </div>
        {(coach.coach_role || coach.town) && <p className="coach-job">{[coach.coach_role !== 'Other' && coach.coach_role, coach.town].filter(Boolean).join(', ')}</p>}
        <BadgeNote coach={coach} className="badge-note on-navy" />

        {(coach.tagline || coach.bio) && (
          <div className="coach-about">
            {coach.tagline && <strong>{coach.tagline}</strong>}
            {coach.bio && <p>{coach.bio}</p>}
          </div>
        )}

        <dl className="coach-stats">
          {[...(founder ? [] : [[listings.length, 'Resource']]), [followerCount, 'Follower'], [followingCount, 'Following']].map(([n, word]) => (
            <div key={word}><dt>{word === 'Following' || n === 1 ? word : word + 's'}</dt><dd>{n}</dd></div>
          ))}
        </dl>

        <div className="coach-actions">
          {isOwnProfile ? (
            <Link className="btn btn-green" to="/seller?tab=page">Edit My Page</Link>
          ) : (
            <button type="button" className={isFollowing ? 'btn btn-ghost' : 'btn btn-green'} aria-pressed={isFollowing} onClick={handleFollow} disabled={followLoading}>
              {isFollowing ? 'Following ✓' : 'Follow'}
            </button>
          )}
          {!isOwnProfile && <MessageButton sellerId={coach.id} listingId={null} listingTitle={null} />}
          <ShareButton url={shareUrl} title={coach.full_name} label={isOwnProfile ? 'Share My Page' : 'Share'} />
        </div>

        {(coach.handle || socials.length > 0) && (
          <p className="coach-links">
            {coach.handle && <span>{handleLabel(coach.handle)}</span>}
            {socials.map(([label, href]) => <a key={label} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}
          </p>
        )}
      </header>

      {founder ? (
        <section className="founder-note">
          <h2 className="coach-heading">Why we <em className="mark-swipe">built this</em></h2>
          <p>Coaches spend countless hours building practice plans and drawing up drills, and most of it never leaves a notebook.</p>
          <p>We built Coaches Pay Coaches so that knowledge doesn't stay stuck in one program. Share what works for your team, and get paid when another coach uses it.</p>
          <div className="post-buttons">
            <Link className="btn btn-green" to="/marketplace">Find a Plan</Link>
            <Link className="btn btn-ghost-dark" to="/coaches">Meet the Coaches</Link>
          </div>
          <p className="muted">Questions or ideas? Email <a className="text-link" href="mailto:cjhappy@coachespaycoaches.org">cjhappy@coachespaycoaches.org</a>.</p>
        </section>
      ) : <div className="dash-body">
        <BundleShelf title="Bundles" sellerId={coach.id} limit={20} style={{ marginBottom: '2.5rem' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
          <h2 className="coach-heading">Resources by <em className="mark-swipe">{coach.full_name?.split(' ')[0]}</em></h2>
          {sports.length > 1 && (
            <div className="page-pills" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                onClick={() => setSportFilter('all')}
                className="tag"
                style={{ cursor: 'pointer', border: 'none', background: sportFilter === 'all' ? 'var(--navy)' : 'var(--cream-card)', color: sportFilter === 'all' ? 'var(--yellow)' : 'var(--navy)' }}
              >
                All
              </button>
              {sports.map(s => (
                <button
                  key={s}
                  onClick={() => setSportFilter(s)}
                  className="tag"
                  style={{ cursor: 'pointer', border: 'none', background: sportFilter === s ? 'var(--navy)' : 'var(--cream-card)', color: sportFilter === s ? 'var(--yellow)' : 'var(--navy)' }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
        {listings.length === 0 ? (
          isOwnProfile
            ? <EmptyState message="Your page is ready. Now give coaches something to open." cta="Post Your First Resource" onAction={() => navigate('/seller?new=1')} />
            : <EmptyState message={`${coach.full_name?.split(' ')[0]} hasn't posted anything yet. Follow to hear when they do.`} />
        ) : (
          <div className="rgrid">
            {visibleListings.map(l => <ResourceCard key={l.id} listing={l} save label={featuredIds.includes(l.id) ? '★ Featured' : undefined} />)}
          </div>
        )}
      </div>}

      {reviews.length > 0 && <CoachReviews reviews={reviews} />}
    </div>
  )
}
