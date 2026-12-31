import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { COACH_SELECT } from '../lib/queries'
import { peek, remember } from '../lib/cache'
import StarRating from '../components/StarRating'
import Avatar from '../components/Avatar'
import { Helmet } from 'react-helmet-async'
import MessageButton from '../components/MessageButton'
import SiteNav from '../components/SiteNav'
import { ListingPlaceholder } from '../components/BrandMarks'
import ErrorState from '../components/ErrorState'
import EmptyState from '../components/EmptyState'
import BundleShelf from '../components/BundleShelf'
import { notify } from '../lib/notify'
import { authPath } from '../lib/authPath'
import { coachPath, coachUrl, handleLabel, webLink } from '../lib/handle'

function CopyLinkButton({ url }) {
  const [copied, setCopied] = useState(false)
  function handleCopy() {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      onClick={handleCopy}
      style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.65rem 1rem', background: 'var(--navy)', border: '1.5px solid var(--navy)', borderRadius: '8px', color: 'var(--yellow)', cursor: 'pointer', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.8rem', textTransform: 'uppercase', letterSpacing: '.05em', width: '100%', textAlign: 'left' }}
    >
      {copied ? 'Copied!' : 'Copy Link'}
    </button>
  )
}

function ShareCard({ url, name }) {
  const shareText = 'Check out ' + name + ' on Coaches Pay Coaches'
  const twitterUrl = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText) + '&url=' + encodeURIComponent(url) + '&hashtags=coaching,youthsports'
  return (
    <div className="cpc-card" style={{ padding: '1rem' }}>
      <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.75rem', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.75rem' }} className="muted">
        Share Profile
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
        <a href={twitterUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.65rem 1rem', background: '#000', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', textDecoration: 'none', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.8rem', textTransform: 'uppercase', letterSpacing: '.05em' }}>
          X — Share on X
        </a>
        <button onClick={() => { navigator.clipboard.writeText(url); alert('Link copied! Paste it in your Instagram bio, story, or DM.') }} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.65rem 1rem', background: 'linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)', border: 'none', borderRadius: '8px', color: '#fff', cursor: 'pointer', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.8rem', textTransform: 'uppercase', letterSpacing: '.05em', width: '100%', textAlign: 'left' }}>
          Copy for Instagram
        </button>
        <CopyLinkButton url={url} />
      </div>
    </div>
  )
}

// Lifted out of the component so the header stats (follower count, avg
// rating) and the reviews section below can share one fetch instead of
// each running their own query.
function CoachReviews({ reviews }) {
  const avgRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0

  return (
    <div className="dash-body" style={{ borderTop: '1px solid var(--border-on-cream)', paddingTop: '2rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="section-label" style={{ margin: 0 }}>Reviews ({reviews.length})</div>
        {reviews.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <StarRating rating={Math.round(avgRating)} size={16} />
            <span className="muted" style={{ fontSize: '.85rem' }}>{avgRating.toFixed(1)}</span>
          </div>
        )}
      </div>
      {reviews.length === 0 ? (
        <EmptyState message="No reviews yet." />
      ) : (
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
      )}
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
      <Helmet>
        <title>{coach.full_name} — Coaches Pay Coaches</title>
        <meta name="description" content={coach.bio || 'Browse coaching resources from ' + coach.full_name + ' on Coaches Pay Coaches.'} />
        <meta property="og:title" content={coach.full_name + ' — Coaches Pay Coaches'} />
        <meta property="og:description" content={coach.bio || 'Browse coaching resources from ' + coach.full_name + '.'} />
        <meta property="og:url" content={shareUrl} />
      </Helmet>

      <SiteNav active="coaches" />

      <div style={{
        position: 'relative',
        padding: '3rem 5%',
        background: coach.banner_url
          ? `linear-gradient(rgba(13,50,71,0.55), rgba(13,50,71,0.55)), url(${coach.banner_url}) center/cover no-repeat`
          : `linear-gradient(135deg, ${coach.banner_color || 'var(--navy)'} 0%, var(--navy-mid) 55%, var(--navy-light) 100%)`,
        overflow: 'hidden'
      }}>
        {/* Decorative brand accent — a diagonal yellow stripe over the
            banner (color, image, or default gradient). */}
        <div style={{
          position: 'absolute', top: 0, right: '-10%', width: '55%', height: '140%',
          background: 'var(--yellow)', opacity: 0.06, transform: 'rotate(-12deg)', pointerEvents: 'none'
        }} />

        <button className="btn btn-ghost" style={{ padding: '8px 16px', fontSize: '13px', marginBottom: '2rem', position: 'relative' }} onClick={() => navigate(-1)}>
          Back
        </button>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '2rem', flexWrap: 'wrap', position: 'relative' }}>
          <Avatar url={coach.avatar_url} name={coach.full_name} size={100} radius={20} />

          <div style={{ flex: 1, minWidth: '200px' }}>
            <div className="section-label" style={{ marginBottom: '8px' }}>Coach Profile</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <h1 style={{ fontFamily: 'var(--font-header)', fontWeight: 400, fontSize: 'clamp(28px, 4vw, 48px)', textTransform: 'uppercase', lineHeight: 1, margin: 0, color: 'var(--white)' }}>
                {coach.full_name}
              </h1>
              {coach.verified && (
                <span style={{ background: 'var(--yellow)', border: '1px solid var(--navy)', color: 'var(--navy)', fontSize: '10px', fontWeight: 800, padding: '3px 9px', borderRadius: '100px', letterSpacing: '.06em', textTransform: 'uppercase' }}>
                  ✓ Verified
                </span>
              )}
            </div>

            {coach.tagline && (
              <p style={{ color: 'var(--yellow)', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.95rem', marginBottom: '10px' }}>
                {coach.tagline}
              </p>
            )}

            {coach.handle && <p style={{ color: 'var(--off)', opacity: .85, fontSize: '.85rem', marginBottom: '10px', overflowWrap: 'anywhere' }}>{handleLabel(coach.handle)}</p>}

            {socials.length > 0 && (
              <div style={{ display: 'flex', gap: '14px', marginBottom: '10px', flexWrap: 'wrap' }}>
                {socials.map(([label, href]) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--off)', fontSize: '.8rem', fontWeight: 700, textDecoration: 'none', opacity: .85 }}>{label}</a>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '16px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.2rem', color: 'var(--white)' }}>{followerCount}</span>
                <span style={{ color: 'var(--muted)', fontSize: '.8rem', marginLeft: '4px' }}>Followers</span>
              </div>
              <div>
                <span style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.2rem', color: 'var(--white)' }}>{followingCount}</span>
                <span style={{ color: 'var(--muted)', fontSize: '.8rem', marginLeft: '4px' }}>Following</span>
              </div>
              <div>
                <span style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.2rem', color: 'var(--white)' }}>{listings.length}</span>
                <span style={{ color: 'var(--muted)', fontSize: '.8rem', marginLeft: '4px' }}>Resources</span>
              </div>
              {reviews.length > 0 && (
                <div>
                  <span style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.2rem', color: 'var(--white)' }}>★ {avgRating.toFixed(1)}</span>
                  <span style={{ color: 'var(--muted)', fontSize: '.8rem', marginLeft: '4px' }}>({reviews.length} review{reviews.length === 1 ? '' : 's'})</span>
                </div>
              )}
            </div>

            {sports.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                {sports.map(s => <span key={s} className="tag" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid var(--border)', color: 'var(--off)' }}>{s}</span>)}
              </div>
            )}

            {coach.bio && (
              <p style={{ color: 'var(--off)', opacity: .85, fontSize: '.95rem', lineHeight: 1.7, maxWidth: '600px', marginBottom: '16px' }}>
                {coach.bio}
              </p>
            )}

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {!isOwnProfile ? (
                <button
                  className={isFollowing ? 'btn btn-ghost' : 'btn btn-green'}
                  onClick={handleFollow}
                  disabled={followLoading}
                  style={{ padding: '10px 28px' }}
                >
                  {followLoading ? '...' : isFollowing ? 'Following ✓' : 'Follow'}
                </button>
              ) : (
                <button className="btn btn-ghost" onClick={() => navigate('/seller')} style={{ padding: '10px 28px' }}>
                  Edit Profile
                </button>
              )}
              {!isOwnProfile && (
                <MessageButton sellerId={coach.id} listingId={null} listingTitle={null} />
              )}
            </div>
          </div>

          <ShareCard url={shareUrl} name={coach.full_name} />
        </div>
      </div>

      <CoachReviews reviews={reviews} />

      <div className="dash-body">
        <BundleShelf title="Bundles" sellerId={coach.id} limit={20} style={{ marginBottom: '2.5rem' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
          <div className="section-label" style={{ margin: 0 }}>
            Resources by {coach.full_name?.split(' ')[0]}
          </div>
          {sports.length > 1 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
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
          <EmptyState message="This coach has not uploaded any resources yet." />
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
                  <button className="btn btn-green" style={{ padding: '8px 18px', fontSize: '13px' }} onClick={() => navigate('/listing/' + listing.id)}>View</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
