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
import { ListingPlaceholder } from '../components/BrandMarks'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import BundleShelf from '../components/BundleShelf'
import { notify } from '../lib/notify'
import { authPath } from '../lib/authPath'
import { coachPath, coachUrl, handleLabel, webLink } from '../lib/handle'

// Opens the phone's own share menu. On a computer it copies the link.
function ShareButton({ url, name, own }) {
  const [copied, setCopied] = useState(false)
  async function share() {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: name + ' on Coaches Pay Coaches', url }); return } catch (err) { if (err.name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch { window.prompt('Copy this link:', url) }
  }
  return <button type="button" className="btn btn-ghost" onClick={share}><span aria-live="polite">{copied ? 'Link Copied' : own ? 'Share My Page' : 'Share'}</span></button>
}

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
            <span className="muted" style={{ fontSize: '.85rem' }}>{avgRating.toFixed(1)}</span>
          </div>
        )}
      </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {reviews.map(review => (
            <div key={review.id} className="cpc-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '10px', color: 'var(--yellow)' }}>
                    {review.profiles?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'}
                  </div>
                  <div>
                    <span style={{ color: 'var(--navy)', fontSize: '.9rem', fontWeight: 700 }}>{review.profiles?.full_name}</span>
                    {review.listings?.title && <div className="muted" style={{ fontSize: '.75rem' }}>on {review.listings.title}</div>}
                  </div>
                </div>
                <span className="muted" style={{ fontSize: '.78rem' }}>{new Date(review.created_at).toLocaleDateString()}</span>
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
              {coach.verified && <span className="verified">✓ Verified</span>}
              {reviews.length > 0 && <a href="#reviews"><b aria-hidden="true">★</b> {avgRating.toFixed(1)} ({reviews.length} review{reviews.length === 1 ? '' : 's'})</a>}
            </p>
          </div>
        </div>

        {(coach.tagline || coach.bio) && (
          <div className="coach-about">
            {coach.tagline && <strong>{coach.tagline}</strong>}
            {coach.bio && <p>{coach.bio}</p>}
          </div>
        )}

        <dl className="coach-stats">
          {[[listings.length, 'Resource'], [followerCount, 'Follower'], [followingCount, 'Following']].map(([n, word]) => (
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
          <ShareButton url={shareUrl} name={coach.full_name} own={isOwnProfile} />
        </div>

        {(coach.handle || socials.length > 0) && (
          <p className="coach-links">
            {coach.handle && <span>{handleLabel(coach.handle)}</span>}
            {socials.map(([label, href]) => <a key={label} href={href} target="_blank" rel="noopener noreferrer">{label}</a>)}
          </p>
        )}
      </header>

      <div className="dash-body">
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
          <div className="dash-grid">
            {visibleListings.map(listing => (
              <div key={listing.id} className="cpc-card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', position: 'relative' }}>
                {featuredIds.includes(listing.id) && (
                  <span style={{ position: 'absolute', top: '1rem', left: '1rem', zIndex: 2, background: 'var(--yellow)', border: '1px solid var(--navy)', color: 'var(--navy)', fontSize: '9px', fontWeight: 800, padding: '2px 8px', borderRadius: '100px', letterSpacing: '.05em' }}>
                    ★ FEATURED
                  </span>
                )}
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
                  <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.05rem', textTransform: 'uppercase', marginBottom: '6px', lineHeight: 1.2, color: 'var(--navy)' }}>{listing.title}</div>
                  <p className="muted" style={{ fontSize: '.85rem', lineHeight: 1.6, marginBottom: '10px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{listing.description}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '1rem', borderTop: '1px solid var(--border-on-cream)' }}>
                  <div style={{ color: 'var(--navy)', background: 'var(--yellow)', padding: '2px 10px', borderRadius: '5px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.1rem' }}>
                    {listing.price === 0 ? 'FREE' : '$' + Number(listing.price).toFixed(2)}
                  </div>
                  <Link className="btn btn-green" style={{ padding: '8px 18px', fontSize: '13px' }} to={'/listing/' + listing.id} aria-label={'View ' + listing.title}>View</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {reviews.length > 0 && <CoachReviews reviews={reviews} />}
    </div>
  )
}
