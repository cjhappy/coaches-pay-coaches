import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { track } from '../lib/track'
import { addRecent } from '../lib/visitor'
import { ListingBadges, BuyerCount } from '../components/ListingBadges'
import { openFile, requestFile } from '../lib/download'
import { getReadySellerIds, buyableFilter } from '../lib/buyable'
import StarRating from '../components/StarRating'
import ReviewForm from '../components/ReviewForm'
import MessageButton from '../components/MessageButton'
import { Helmet } from 'react-helmet-async'
import SiteNav from '../components/SiteNav'
import { ListingPlaceholder } from '../components/BrandMarks'
import ReportButton from '../components/ReportButton'
import Avatar from '../components/Avatar'
import SaveButton from '../components/SaveButton'
import CommentSection from '../components/CommentSection'
import EmptyState from '../components/EmptyState'
import ShareGraphic from '../components/ShareGraphic'
import { sportPath } from '../lib/catalog'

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
      style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.75rem 1rem', background: 'var(--navy)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--off)', cursor: 'pointer', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.85rem', textTransform: 'uppercase', letterSpacing: '.05em', width: '100%', textAlign: 'left' }}
    >
      {copied ? 'Copied!' : 'Copy Link'}
    </button>
  )
}

function ShareCard({ url, title, onMakeGraphic }) {
  const shareText = 'Check out ' + title + ' on Coaches Pay Coaches'
  const twitterUrl = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText) + '&url=' + encodeURIComponent(url) + '&hashtags=coaching,youthsports'
  return (
    <div className="cpc-card" style={{ padding: '1.25rem' }}>
      <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.85rem', textTransform: 'uppercase', letterSpacing: '.05em', color: 'var(--muted-on-cream)', marginBottom: '1rem' }}>
        Share This Resource
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
        <a href={twitterUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.75rem 1rem', background: '#000', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', textDecoration: 'none', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.85rem', textTransform: 'uppercase', letterSpacing: '.05em' }}>
          X - Share on X
        </a>
        <button onClick={() => { navigator.clipboard.writeText(url); alert('Link copied! Paste it in your Instagram bio, story, or DM.') }} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.75rem 1rem', background: 'linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)', border: 'none', borderRadius: '8px', color: '#fff', cursor: 'pointer', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.85rem', textTransform: 'uppercase', letterSpacing: '.05em', width: '100%', textAlign: 'left' }}>
          Copy Link for Instagram
        </button>
        <CopyLinkButton url={url} />
        {onMakeGraphic && <button type="button" className="btn btn-green" style={{ justifyContent: 'center' }} onClick={onMakeGraphic}>Make a Share Graphic</button>}
      </div>
    </div>
  )
}

function ErrorBox({ message }) {
  if (!message) return null
  return (
    <div style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)', borderRadius: '8px', padding: '0.75rem 1rem', marginTop: '0.75rem' }}>
      <p style={{ color: '#b91c1c', fontSize: '.82rem', margin: 0, lineHeight: 1.5 }}>⚠ {message}</p>
    </div>
  )
}

function VerifiedBadge() {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '4px',
      background: 'var(--yellow)', border: '1px solid var(--navy)',
      color: 'var(--navy)', fontSize: '10px', fontWeight: 700,
      padding: '2px 8px', borderRadius: '100px', letterSpacing: '.06em',
      textTransform: 'uppercase', whiteSpace: 'nowrap'
    }}>
      ✓ Verified
    </span>
  )
}

const MAX_QUANTITY = 50 // must match create-checkout.js

export default function ListingDetail() {
  const { id } = useParams()
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [listing, setListing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [purchasing, setPurchasing] = useState(false)
  const [error, setError] = useState(null)
  const [reviews, setReviews] = useState([])
  const [related, setRelated] = useState([])
  const [hasPurchased, setHasPurchased] = useState(false)
  const [hasReviewed, setHasReviewed] = useState(false)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [refundConsent, setRefundConsent] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [makingGraphic, setMakingGraphic] = useState(false)

  useEffect(() => {
    fetchListing()
    if (new URLSearchParams(window.location.search).get('cancelled') === 'true') {
      setError('Checkout was cancelled. No charge was made.')
    }
  }, [id])

  async function fetchListing() {
    // fetch verified from profiles too
    const { data, error } = await supabase
      .from('listings')
      .select('*, profiles(full_name, stripe_charges_enabled, avatar_url, verified)')
      .eq('id', id)
      .single()
    if (!error) {
      setListing(data)
      track('listing_view', data.id)
      addRecent(data.id)
      fetchRelated(data)
    }

    const { data: reviewData } = await supabase
      .from('reviews')
      .select('*, profiles(full_name, avatar_url)')
      .eq('listing_id', id)
      .order('created_at', { ascending: false })
    setReviews(reviewData || [])

    if (user) {
      const { data: purchaseData } = await supabase
        .from('purchases')
        .select('id')
        .eq('buyer_id', user.id)
        .eq('listing_id', id)
        .eq('status', 'completed')
        .limit(1)
      setHasPurchased((purchaseData || []).length > 0)

      const { data: reviewCheck } = await supabase
        .from('reviews')
        .select('id')
        .eq('buyer_id', user.id)
        .eq('listing_id', id)
        .maybeSingle()
      setHasReviewed(!!reviewCheck)
    }

    setLoading(false)
  }

  async function fetchRelated(currentListing) {
    const readySellerIds = await getReadySellerIds().catch(() => [])
    const { data } = await supabase
      .from('listings')
      .select('*, profiles(full_name, verified)')
      .eq('sport', currentListing.sport)
      .neq('id', currentListing.id)
      .or(buyableFilter(readySellerIds))
      .limit(3)
    setRelated(data || [])
  }

  async function handlePurchase() {
    if (!refundConsent) { setError('Please confirm you have read and agree to the no-refund policy.'); return }

    if (!listing.profiles?.stripe_charges_enabled) {
      setError('This seller has not set up payments yet. Please check back later.')
      return
    }
    if (listing.price > 0 && listing.price < 3) {
      setError('This listing has an invalid price. Please contact support.')
      return
    }
    if (profile?.id === listing.seller_id) {
      setError('You cannot purchase your own listing.')
      return
    }

    setPurchasing(true)
    setError(null)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/.netlify/functions/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Omit Authorization entirely for guests — create-checkout treats
          // a missing/no session as a guest checkout, not an error.
          ...(session?.access_token ? { 'Authorization': `Bearer ${session.access_token}` } : {})
        },
        body: JSON.stringify({ listingId: listing.id, buyerId: profile?.id, quantity, returnUrl: window.location.origin })
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      // Give tracking a moment, but never hold up checkout for it
      await Promise.race([track('checkout_start', listing.id), new Promise(r => setTimeout(r, 600))])
      window.location.href = data.url
    } catch (err) {
      const msg = err.message || ''
      if (msg.includes('not finished Stripe onboarding') || msg.includes('not connected Stripe')) {
        setError('This seller hasn\'t finished setting up payments yet. Please check back later.')
      } else if (msg.includes('stripe_account_id') || msg.includes('Stripe')) {
        setError('Payment setup issue with this seller. Please try again later.')
      } else if (msg.includes('Listing not found')) {
        setError('This listing is no longer available.')
      } else if (msg.includes('network') || msg.includes('fetch')) {
        setError('Network error — please check your connection and try again.')
      } else {
        setError('Something went wrong. Please try again or contact support.')
      }
    }

    setPurchasing(false)
  }

  async function handleDownload() {
    setError(null)
    try {
      await openFile(async () => {
        // Free files need no account, so the server hands out the link
        if (listing.price === 0) return (await requestFile({ listingId: listing.id })).url
        const { data, error } = await supabase.storage.from('listings-files').createSignedUrl(listing.file_url, 300)
        if (error) throw error
        return data.signedUrl
      })
      if (listing.price === 0) track('free_download', listing.id)
    } catch {
      setError('Could not open the file. Please try again.')
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/auth')
  }

  if (loading) return <div className="page-body cream-page" style={{ padding: '4rem 5%' }}><span className="muted">Loading...</span></div>
  if (!listing) return <div className="page-body cream-page" style={{ padding: '4rem 5%' }}><span className="muted">Listing not found.</span></div>

  const sellerReady = !!listing.profiles?.stripe_charges_enabled
  const isOwnListing = user?.id === listing.seller_id
  const shareUrl = 'https://coachespaycoaches.org/listing/' + listing.id
  const avgRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0

  return (
    <div className="page-body cream-page">
      <Helmet>
        <title>{listing.title} — Coaches Pay Coaches</title>
        <meta name="description" content={listing.description?.slice(0, 155)} />
        <meta property="og:title" content={listing.title + ' — Coaches Pay Coaches'} />
        <meta property="og:description" content={listing.description?.slice(0, 155)} />
        <meta property="og:image" content={listing.thumbnail_url || 'https://coachespaycoaches.org/og-image.png'} />
        <meta property="og:url" content={shareUrl} />
      </Helmet>

      <SiteNav active="marketplace" />

      <div style={{ padding: '2.5rem 5%', maxWidth: '900px', margin: '0 auto' }}>
        <button className="btn btn-ghost-dark" style={{ padding: '8px 16px', fontSize: '13px', marginBottom: '2rem' }} onClick={() => navigate('/marketplace')}>
          Back
        </button>

        <div className="listing-detail-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '2rem', alignItems: 'start' }}>
          <div>
            {listing.thumbnail_url ? (
              <img src={listing.thumbnail_url} alt={listing.title} style={{ width: '100%', height: '260px', objectFit: 'cover', borderRadius: '12px', marginBottom: '1.5rem' }} />
            ) : (
              <ListingPlaceholder height={260} style={{ marginBottom: '1rem' }} />
            )}

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '1rem' }}>
              <ListingBadges listing={listing} />
              {listing.sport && <Link className="tag" to={sportPath(listing.sport)}>{listing.sport}</Link>}
              {listing.sport && listing.category && <Link className="tag" to={sportPath(listing.sport, listing.category)}>{listing.category}</Link>}
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
              <h1 style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: 'clamp(28px, 4vw, 42px)', textTransform: 'uppercase', lineHeight: 1, color: 'var(--navy)', margin: 0 }}>
                {listing.title}
              </h1>
              {!isOwnListing && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                  <SaveButton listingId={listing.id} />
                  <ReportButton
                    contentType="listing"
                    contentId={listing.id}
                    reportedUserId={listing.seller_id}
                    contentSnapshot={listing.title}
                  />
                </div>
              )}
            </div>

            <BuyerCount listing={listing} style={{ marginBottom: '1rem', fontSize: '.95rem' }} />

            {reviews.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
                <StarRating rating={Math.round(avgRating)} />
                <span className="muted" style={{ fontSize: '.85rem' }}>
                  {avgRating.toFixed(1)} ({reviews.length} review{reviews.length !== 1 ? 's' : ''})
                </span>
              </div>
            )}

            {listing.profiles?.full_name && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1.5rem', cursor: 'pointer', flexWrap: 'wrap' }} onClick={() => navigate('/coach/' + listing.seller_id)}>
                <Avatar url={listing.profiles.avatar_url} name={listing.profiles.full_name} size={32} radius={8} />
                <div>
                  <div className="muted" style={{ fontSize: '.75rem' }}>Posted by</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ color: 'var(--navy)', fontSize: '.9rem', fontWeight: 700, textDecoration: 'underline' }}>{listing.profiles.full_name}</div>
                    {listing.profiles?.verified && <VerifiedBadge />}
                  </div>
                </div>
              </div>
            )}

            <div className="section-label">About this resource</div>
            <p style={{ color: 'var(--navy)', lineHeight: 1.8, fontSize: '.95rem', marginTop: '0.5rem' }}>
              {listing.description}
            </p>

            <div style={{ marginTop: '2.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                <div className="section-label" style={{ margin: 0 }}>
                  Reviews {reviews.length > 0 && '(' + reviews.length + ')'}
                </div>
                {hasPurchased && !hasReviewed && !isOwnListing && (
                  <button className="btn btn-ghost-dark" style={{ padding: '8px 16px', fontSize: '13px' }} onClick={() => setShowReviewForm(!showReviewForm)}>
                    {showReviewForm ? 'Cancel' : 'Write a Review'}
                  </button>
                )}
              </div>

              {showReviewForm && (
                <ReviewForm listing={listing} onSubmit={() => { setShowReviewForm(false); setHasReviewed(true); fetchListing() }} />
              )}

              {reviews.length === 0 ? (
                <EmptyState message="No reviews yet. Be the first to review this resource." />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {reviews.map(review => (
                    <div key={review.id} className="cpc-card" style={{ padding: '1.25rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '10px', color: 'var(--navy)' }}>
                            {review.profiles?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'}
                          </div>
                          <span style={{ color: 'var(--navy)', fontSize: '.9rem', fontWeight: 700 }}>{review.profiles?.full_name}</span>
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

            <CommentSection listing={listing} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="cpc-card listing-buy-box" style={{ padding: '1.75rem' }}>
              <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2.2rem', marginBottom: '0.25rem' }}>
                {listing.price === 0 ? 'FREE' : '$' + Number(listing.price).toFixed(2)}
              </div>
              <p className="muted" style={{ fontSize: '.85rem', marginBottom: '1.5rem' }}>
                {listing.price === 0 ? 'Download for free.' : 'One-time purchase. Instant access.'}
              </p>

              <div style={{ borderTop: '1px solid var(--border-on-cream)', paddingTop: '1.25rem', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span className="muted" style={{ fontSize: '.85rem' }}>File</span>
                  <span style={{ color: 'var(--navy)', fontSize: '.85rem' }}>{listing.file_name}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span className="muted" style={{ fontSize: '.85rem' }}>Sport</span>
                  <span style={{ color: 'var(--navy)', fontSize: '.85rem' }}>{listing.sport}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="muted" style={{ fontSize: '.85rem' }}>Category</span>
                  <span style={{ color: 'var(--navy)', fontSize: '.85rem' }}>{listing.category}</span>
                </div>
              </div>

              {isOwnListing ? (
                <div style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '8px', padding: '1rem', color: 'var(--navy)', fontWeight: 600, fontSize: '.85rem', textAlign: 'center' }}>
                  This is your listing.
                  {listing.price > 0 && !sellerReady && (
                    <div style={{ marginTop: '.75rem', fontWeight: 500 }}>
                      Buyers can't see it yet. <a href="/seller" style={{ color: 'var(--navy)', fontWeight: 700, textDecoration: 'underline' }}>Connect Stripe</a> to put it on the marketplace.
                    </div>
                  )}
                </div>
              ) : listing.price === 0 ? (
                <button className="btn btn-green" style={{ width: '100%', justifyContent: 'center' }} onClick={handleDownload}>
                  Download Free
                </button>
              ) : !sellerReady ? (
                <>
                {hasPurchased && (
                  <button className="btn btn-green" style={{ width: '100%', justifyContent: 'center', marginBottom: '1rem' }} onClick={handleDownload}>
                    Download Again
                  </button>
                )}
                <div style={{ background: 'rgba(185,28,28,0.06)', border: '1px solid rgba(185,28,28,0.3)', borderRadius: '8px', padding: '1rem', color: '#b91c1c', fontWeight: 600, fontSize: '.85rem', textAlign: 'center' }}>
                  This resource isn't available to buy yet.
                </div>
                </>
              ) : (
                <>
                  {hasPurchased && (
                    <>
                      <button className="btn btn-green" style={{ width: '100%', justifyContent: 'center' }} onClick={handleDownload}>
                        Download Again
                      </button>
                      <p className="muted" style={{ fontSize: '.85rem', fontWeight: 700, margin: '1.25rem 0 .75rem' }}>
                        Need more copies?
                      </p>
                    </>
                  )}

                  <div style={{ background: 'rgba(55,109,127,0.08)', border: '1px solid rgba(55,109,127,0.3)', borderRadius: '8px', padding: '0.9rem 1rem', marginBottom: '1rem' }}>
                    <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.78rem', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--teal)', marginBottom: '4px' }}>
                      🔒 Seller Protected Marketplace
                    </div>
                    <p className="muted" style={{ fontSize: '.78rem', lineHeight: 1.5, margin: 0 }}>
                      All sales are final. Digital files cannot be returned once delivered. Coaches on this platform have invested real time and expertise into their work.
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                    <span style={{ color: 'var(--navy)', fontSize: '.85rem', fontWeight: 700 }}>Copies</span>
                    <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid var(--navy)', borderRadius: '8px', overflow: 'hidden' }}>
                      <button type="button" aria-label="Fewer copies" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}
                        style={{ width: '40px', height: '40px', border: 'none', background: 'transparent', color: 'var(--navy)', fontSize: '1.2rem', cursor: quantity <= 1 ? 'not-allowed' : 'pointer', opacity: quantity <= 1 ? 0.35 : 1 }}>−</button>
                      <span aria-live="polite" style={{ minWidth: '36px', textAlign: 'center', color: 'var(--navy)', fontWeight: 800 }}>{quantity}</span>
                      <button type="button" aria-label="More copies" disabled={quantity >= MAX_QUANTITY} onClick={() => setQuantity(q => Math.min(MAX_QUANTITY, q + 1))}
                        style={{ width: '40px', height: '40px', border: 'none', background: 'transparent', color: 'var(--navy)', fontSize: '1.2rem', cursor: quantity >= MAX_QUANTITY ? 'not-allowed' : 'pointer', opacity: quantity >= MAX_QUANTITY ? 0.35 : 1 }}>+</button>
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '1rem' }}>
                    <input
                      type="checkbox"
                      checked={refundConsent}
                      onChange={e => { setRefundConsent(e.target.checked); setError(null) }}
                      style={{ marginTop: '3px', accentColor: 'var(--green)', flexShrink: 0, width: '15px', height: '15px', cursor: 'pointer' }}
                    />
                    <span className="muted" style={{ fontSize: '.78rem', lineHeight: 1.5 }}>
                      I understand that all sales are final. I have reviewed the listing and agree to the{' '}
                      <a href="/refunds" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--navy)', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}>
                        no-refund policy
                      </a>.
                    </span>
                  </label>

                  <button
                    className="btn btn-green"
                    style={{ width: '100%', justifyContent: 'center', opacity: refundConsent ? 1 : 0.45, cursor: refundConsent ? 'pointer' : 'not-allowed' }}
                    onClick={handlePurchase}
                    disabled={purchasing}
                  >
                    {purchasing ? 'Redirecting...' : (quantity > 1 ? `Purchase ${quantity} copies · $` : 'Purchase $') + (Number(listing.price) * quantity).toFixed(2)}
                  </button>

                  {!user && (
                    <p className="muted" style={{ fontSize: '.75rem', textAlign: 'center', marginTop: '10px', lineHeight: 1.5 }}>
                      Buying as a guest — we'll email your download link.{' '}
                      <a href="/auth" style={{ color: 'var(--navy)', fontWeight: 700, textDecoration: 'underline' }}>
                        Log in
                      </a> to save it to a library instead.
                    </p>
                  )}
                </>
              )}

              <ErrorBox message={error} />

              {!isOwnListing && (
                <MessageButton
                  sellerId={listing.seller_id}
                  listingId={listing.id}
                  listingTitle={listing.title}
                  variant="ghost-dark"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '.75rem' }}
                />
              )}

              <p className="muted" style={{ fontSize: '.75rem', textAlign: 'center', marginTop: '1rem' }}>
                {listing.price === 0 ? 'No charges.' : 'Secure checkout powered by Stripe.'}
              </p>
            </div>

            <ShareCard url={shareUrl} title={listing.title} onMakeGraphic={isOwnListing && (listing.price === 0 || sellerReady) ? () => setMakingGraphic(true) : null} />
            {makingGraphic && <ShareGraphic listing={listing} sellerName={listing.profiles?.full_name} onClose={() => setMakingGraphic(false)} />}
          </div>
        </div>

        {related.length > 0 && (
          <div style={{ marginTop: '3rem', borderTop: '1px solid var(--border-on-cream)', paddingTop: '2.5rem' }}>
            <div className="section-label" style={{ marginBottom: '1.5rem' }}>More {listing.sport} Resources</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '1rem' }}>
              {related.map(r => (
                <div key={r.id} className="cpc-card" style={{ padding: '1.25rem', cursor: 'pointer' }} onClick={() => navigate('/listing/' + r.id)}>
                  {r.thumbnail_url ? (
                    <img src={r.thumbnail_url} alt={r.title} style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '8px', marginBottom: '1rem' }} loading="lazy" decoding="async" />
                  ) : (
                    <ListingPlaceholder height={120} style={{ marginBottom: '1rem' }} />
                  )}
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                    <span className="tag">{r.sport}</span>
                    <span className="tag">{r.category}</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', marginBottom: '4px', lineHeight: 1.2, color: 'var(--navy)' }}>{r.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                    {r.profiles?.full_name && (
                      <div className="muted" style={{ fontSize: '.78rem' }}>by {r.profiles.full_name}</div>
                    )}
                    {r.profiles?.verified && (
                      <span style={{ background: 'var(--yellow)', border: '1px solid var(--navy)', color: 'var(--navy)', fontSize: '9px', fontWeight: 700, padding: '1px 6px', borderRadius: '100px', letterSpacing: '.05em' }}>✓</span>
                    )}
                  </div>
                  <div style={{ color: 'var(--navy)', background: 'var(--yellow)', display: 'inline-block', padding: '1px 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1rem' }}>
                    {r.price === 0 ? 'FREE' : '$' + Number(r.price).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}