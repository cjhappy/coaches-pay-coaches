import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { track } from '../lib/track'
import { addRecent } from '../lib/visitor'
import { ListingBadges, BuyerCount } from '../components/ListingBadges'
import { openFile, requestFile } from '../lib/download'
import { useListings, findListing, listingsChanged } from '../lib/listings'
import { LISTING_SELECT } from '../lib/queries'
import { peek, remember } from '../lib/cache'
import StarRating from '../components/StarRating'
import ReviewForm from '../components/ReviewForm'
import MessageButton from '../components/MessageButton'
import Seo from '../components/Seo'
import { listingSeo } from '../lib/seo'
import SiteNav from '../components/SiteNav'
import ReportButton from '../components/ReportButton'
import SellerCard from '../components/SellerCard'
import Cover from '../components/Cover'
import ResourceCard from '../components/ResourceCard'
import ShareButton from '../components/ShareButton'
import BuyerPromise from '../components/BuyerPromise'
import { fileKind } from '../lib/highlights'
import LookInside from '../components/LookInside'
import Highlights from '../components/Highlights'
import BuyBar from '../components/BuyBar'
import SaveButton from '../components/SaveButton'
import CommentSection from '../components/CommentSection'
import EmptyState from '../components/EmptyState'
import BuyPanel from '../components/BuyPanel'
import BundleShelf from '../components/BundleShelf'
import ShareGraphic from '../components/ShareGraphic'
import { sportPath } from '../lib/catalog'
import ErrorState from '../components/ErrorState'

function ErrorBox({ message }) {
  if (!message) return null
  return (
    <div style={{ background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)', borderRadius: '8px', padding: '0.75rem 1rem', marginTop: '0.75rem' }}>
      <p style={{ color: '#b91c1c', fontSize: '.875rem', margin: 0, lineHeight: 1.5 }}>⚠ {message}</p>
    </div>
  )
}

export default function ListingDetail() {
  const { id } = useParams()
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  // What's already known about it shows at once, then the full answer replaces it
  const known = () => peek('listing:' + id) || findListing(id) || null
  const [listing, setListing] = useState(known)
  const [loading, setLoading] = useState(() => !known())
  const [settled, setSettled] = useState(false)
  const [error, setError] = useState(null)
  const [reviews, setReviews] = useState([])
  const { listings: all } = useListings()
  const [hasPurchased, setHasPurchased] = useState(false)
  const [hasReviewed, setHasReviewed] = useState(false)
  const [showReviewForm, setShowReviewForm] = useState(false)
  const [makingGraphic, setMakingGraphic] = useState(false)
  const [failed, setFailed] = useState(false)
  const latest = useRef(0)
  const buyBox = useRef(null)

  useEffect(() => {
    // Opening a related listing starts clean instead of showing the last one
    setLoading(!known())
    setListing(known())
    setReviews([])
    setSettled(false)
    setFailed(false)
    setError(null)
    setHasPurchased(false)
    setHasReviewed(false)
    setShowReviewForm(false)
    fetchListing()
    if (new URLSearchParams(window.location.search).get('cancelled') === 'true') {
      setError('Checkout was cancelled. No charge was made.')
    }
  }, [id])

  async function fetchListing() {
    // A slower answer for a listing they've already left is ignored
    const request = ++latest.current
    const [{ data: row, error }, { data: purchaseData }, { data: reviewCheck }] = await Promise.all([
      supabase.from('listings').select(LISTING_SELECT).eq('id', id).maybeSingle(),
      user ? supabase.from('purchases').select('id').eq('buyer_id', user.id).eq('listing_id', id).eq('status', 'completed').limit(1) : { data: [] },
      user ? supabase.from('reviews').select('id').eq('buyer_id', user.id).eq('listing_id', id).limit(1) : { data: [] },
    ])
    if (request !== latest.current) return
    // 22P02 is an address that isn't a real listing id
    if (error && error.code !== '22P02') { setFailed(true); setLoading(false); return }
    const { reviews: reviewData, ...data } = row || {}
    setListing(row ? data : null)
    if (row) {
      remember('listing:' + id, data)
      track('listing_view', data.id)
      addRecent(data.id)
    }
    setReviews((reviewData || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)))
    setHasPurchased((purchaseData || []).length > 0)
    setHasReviewed((reviewCheck || []).length > 0)
    setSettled(true)
    setLoading(false)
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

  if (loading || failed || !listing) return (
    <div className="page-body cream-page">
      <SiteNav active="marketplace" />
      <div style={{ padding: '4rem 5%' }}>
        {loading ? <p className="muted">Loading...</p>
          : failed ? <ErrorState message="We couldn't load this resource right now." onRetry={() => { setFailed(false); setLoading(true); fetchListing() }} />
          : <p style={{ color: 'var(--navy)' }}>This resource is no longer available. <Link className="text-link" to="/marketplace">Browse everything</Link>.</p>}
      </div>
    </div>
  )

  const sellerReady = !!listing.profiles?.stripe_charges_enabled
  const related = (all || []).filter(l => l.sport === listing.sport && l.id !== listing.id).slice(0, 4)
  const isOwnListing = user?.id === listing.seller_id
  const shareUrl = 'https://coachespaycoaches.org/listing/' + listing.id
  const avgRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0

  return (
    <div className="page-body cream-page">
      <Seo page={listingSeo(listing, reviews)} />

      <SiteNav active="marketplace" />

      <div style={{ padding: '2.5rem 5%', maxWidth: '900px', margin: '0 auto' }}>
        <button className="btn btn-ghost-dark" style={{ padding: '8px 16px', fontSize: '.875rem', marginBottom: '2rem' }} onClick={() => navigate('/marketplace')}>
          Back
        </button>

        <div className="listing-detail-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '2rem', alignItems: 'start' }}>
          <div className="listing-about">
            <Cover listing={listing} big />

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
                <span className="muted" style={{ fontSize: '.875rem' }}>
                  {avgRating.toFixed(1)} ({reviews.length} review{reviews.length !== 1 ? 's' : ''})
                </span>
              </div>
            )}

            <SellerCard listing={listing} />
            <LookInside listing={listing} />
            <Highlights listing={listing} />

            <h2 className="section-label">About this resource</h2>
            <p style={{ color: 'var(--navy)', lineHeight: 1.8, fontSize: '.95rem', marginTop: '0.5rem', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              {listing.description}
            </p>

          </div>
          <div className="listing-talk">
            <BundleShelf title="Get it in a bundle" sellerId={listing.seller_id} listingId={listing.id} style={{ marginTop: '2.5rem' }} />

            <div style={{ marginTop: '2.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                <h2 className="section-label" style={{ margin: 0 }}>
                  Reviews {reviews.length > 0 && '(' + reviews.length + ')'}
                </h2>
                {hasPurchased && !hasReviewed && !isOwnListing && (
                  <button className="btn btn-ghost-dark" style={{ padding: '8px 16px', fontSize: '.875rem' }} onClick={() => setShowReviewForm(!showReviewForm)}>
                    {showReviewForm ? 'Cancel' : 'Write a Review'}
                  </button>
                )}
              </div>

              {showReviewForm && (
                <ReviewForm listing={listing} onSubmit={() => { setShowReviewForm(false); setHasReviewed(true); fetchListing(); listingsChanged() }} />
              )}

              {!settled ? null : reviews.length === 0 ? (
                <EmptyState message="No reviews yet. Be the first to review this resource." />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {reviews.map(review => (
                    <div key={review.id} className="cpc-card" style={{ padding: '1.25rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '.875rem', color: 'var(--navy)' }}>
                            {review.profiles?.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'}
                          </div>
                          <span style={{ color: 'var(--navy)', fontSize: '.9rem', fontWeight: 700 }}>{review.profiles?.full_name}</span>
                        </div>
                        <span className="muted" style={{ fontSize: '.875rem' }}>{new Date(review.created_at).toLocaleDateString()}</span>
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

          <div className="listing-side" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div ref={buyBox} className="cpc-card listing-buy-box" style={{ padding: '1.75rem' }}>
              <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2.2rem', marginBottom: '0.25rem' }}>
                {listing.price === 0 ? 'FREE' : '$' + Number(listing.price).toFixed(2)}
              </div>
              <p className="muted" style={{ fontSize: '.875rem', marginBottom: '1.5rem' }}>
                {[fileKind(listing.file_name), listing.highlights?.pages > 0 && `${listing.highlights.pages} ${listing.highlights.pages === 1 ? 'page' : 'pages'}`, listing.price === 0 ? 'free to download' : 'pay once, keep it'].filter(Boolean).join(', ')}
              </p>

              {isOwnListing ? (
                <div style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '8px', padding: '1rem', color: 'var(--navy)', fontWeight: 600, fontSize: '.875rem', textAlign: 'center' }}>
                  This is your listing.
                  {listing.price > 0 && !sellerReady && (
                    <div style={{ marginTop: '.75rem', fontWeight: 500 }}>
                      Buyers can't see it yet. <a href="/seller" style={{ color: 'var(--navy)', fontWeight: 700, textDecoration: 'underline' }}>Connect your bank</a> to put it on the marketplace.
                    </div>
                  )}
                </div>
              ) : listing.price === 0 ? (
                <button className="btn btn-green" style={{ width: '100%', justifyContent: 'center' }} onClick={handleDownload}>
                  Download Free
                </button>
              ) : user && !settled ? (
                <p className="muted" style={{ textAlign: 'center' }}>Checking your library...</p>
              ) : !sellerReady ? (
                <>
                {hasPurchased && (
                  <button className="btn btn-green" style={{ width: '100%', justifyContent: 'center', marginBottom: '1rem' }} onClick={handleDownload}>
                    Download Again
                  </button>
                )}
                <div style={{ background: 'rgba(185,28,28,0.06)', border: '1px solid rgba(185,28,28,0.3)', borderRadius: '8px', padding: '1rem', color: '#b91c1c', fontWeight: 600, fontSize: '.875rem', textAlign: 'center' }}>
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
                      <p className="muted" style={{ fontSize: '.875rem', fontWeight: 700, margin: '1.25rem 0 .75rem' }}>
                        Need more copies?
                      </p>
                    </>
                  )}

                  <BuyPanel key={listing.id} listing={listing} />
                  <BuyerPromise />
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

              <p className="muted" style={{ fontSize: '.875rem', textAlign: 'center', marginTop: '1rem' }}>
                {listing.price === 0 ? 'No charges.' : ''}
              </p>
            </div>

            <div className="listing-share">
              {isOwnListing && (listing.price === 0 || sellerReady) && <button type="button" className="btn btn-green" onClick={() => setMakingGraphic(true)}>Make a Share Picture</button>}
              <ShareButton url={shareUrl} title={listing.title} label="Share This" className="btn btn-ghost-dark" />
            </div>
            {makingGraphic && <ShareGraphic listing={listing} sellerName={listing.profiles?.full_name} onClose={() => setMakingGraphic(false)} />}
          </div>
        </div>

        {related.length > 0 && (
          <div style={{ marginTop: '3rem', borderTop: '1px solid var(--border-on-cream)', paddingTop: '2.5rem' }}>
            <h2 className="section-label" style={{ marginBottom: '1.5rem' }}>More {listing.sport} Resources</h2>
            <div className="rgrid">{related.map(r => <ResourceCard key={r.id} listing={r} />)}</div>
          </div>
        )}
      </div>
      {!isOwnListing && (listing.price === 0 || (sellerReady && !hasPurchased)) && <BuyBar target={buyBox} listing={listing} />}
    </div>
  )
}