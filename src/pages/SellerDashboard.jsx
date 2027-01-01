import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { listingsChanged } from '../lib/listings'
import { coachPath } from '../lib/handle'
import { supabase } from '../lib/supabase'
import { PROFILE_COLUMNS } from '../lib/profileColumns'
import ListingForm from '../components/ListingForm'
import AddPreviews from '../components/AddPreviews'
import AvatarUploader from '../components/AvatarUploader'
import SellerCompleteness from '../components/SellerCompleteness'
import StorefrontEditor from '../components/StorefrontEditor'
import RevenueChart from '../components/RevenueChart'
import SiteNav from '../components/SiteNav'
import EmptyState from '../components/EmptyState'
import ShareGraphic from '../components/ShareGraphic'
import SellerOffers from '../components/SellerOffers'
import OpenRequests from '../components/OpenRequests'
import Cover from '../components/Cover'
import HandleEditor from '../components/HandleEditor'

function BioEditor({ profile, setProfile }) {
  const [bio, setBio] = useState(profile?.bio || '')
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  const BIO_LIMIT = 250
  const charCount = bio.length
  const overLimit = charCount > BIO_LIMIT

  async function saveBio() {
    if (overLimit || charCount === 0) return
    setSaving(true)
    const { error } = await supabase.from('profiles').update({ bio }).eq('id', profile.id)
    setSaving(false)
    if (error) { setFailed(true); return }
    setFailed(false)
    setProfile(prev => ({ ...prev, bio }))
    setEditing(false)
  }

  return (
    <div className="cpc-card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
      <AvatarUploader />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: editing ? '1rem' : '0' }}>
        <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', color: 'var(--navy)' }}>Your Bio</div>
        <button className="btn btn-ghost-dark" style={{ padding: '6px 14px', fontSize: '.875rem' }} onClick={() => { setBio(profile?.bio || ''); setEditing(!editing) }}>
          {editing ? 'Cancel' : 'Edit'}
        </button>
      </div>
      {editing ? (
        <>
          <textarea
            className="form-input"
            aria-label="Your bio"
            value={bio}
            onChange={e => setBio(e.target.value.slice(0, BIO_LIMIT))}
            maxLength={BIO_LIMIT}
            rows={3}
            placeholder="Tell buyers about your coaching background, experience, and specialties..."
            style={{ resize: 'vertical', marginBottom: '0.5rem', borderColor: overLimit ? '#b91c1c' : undefined }}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '.875rem', color: overLimit ? '#b91c1c' : 'var(--muted-on-cream)' }}>
              {charCount}/{BIO_LIMIT} characters {overLimit && '— over limit'}
            </span>
          </div>
          <button className="btn btn-green" style={{ padding: '8px 20px', fontSize: '.875rem', opacity: overLimit ? 0.5 : 1 }} onClick={saveBio} disabled={saving || overLimit}>
            {saving ? 'Saving...' : 'Save Bio'}
          </button>
          {failed && <p role="alert" className="auth-error" style={{ margin: '8px 0 0' }}>That did not save. Please try again.</p>}
        </>
      ) : (
        <p style={{ color: bio ? 'var(--navy)' : 'var(--muted-on-cream)', fontSize: '.9rem', lineHeight: 1.6, marginTop: '8px' }}>
          {bio || 'No bio yet — click Edit to add one.'}
        </p>
      )}
    </div>
  )
}

export default function SellerDashboard() {
  const { user, profile, setProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [listings, setListings] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(searchParams.get('new') === '1')
  const [editListing, setEditListing] = useState(null)
  const [sharing, setSharing] = useState(null) // { listing, justPublished }
  const [notice, setNotice] = useState(null)
  const [newFounder, setNewFounder] = useState(null) // the number their first listing just earned them
  const [needsStripe, setNeedsStripe] = useState(null) // a paid listing just saved without Stripe
  const [stripeLoading, setStripeLoading] = useState(false)
  const [disconnectLoading, setDisconnectLoading] = useState(false)
  const [stripeStatus, setStripeStatus] = useState(null)
  const [checkingStripe, setCheckingStripe] = useState(false)
  const [activeTab, setActiveTab] = useState(['page', 'sales'].includes(searchParams.get('tab')) ? searchParams.get('tab') : 'listings')

  useEffect(() => {
    fetchListings()
    fetchSales()
    if (searchParams.get('stripe') === 'success') {
      setStripeStatus('success')
      pollProfileUntilReady()
    }
    if (searchParams.get('stripe') === 'refresh') setStripeStatus('refresh')
    // Our saved status can be out of date, and it now decides whether paid
    // listings show, so check with Stripe whenever it says "not ready".
    if (!searchParams.get('stripe') && profile?.stripe_account_id && !profile.stripe_charges_enabled) handleManualStripeRefresh()
  }, [])

  function openTab(tab) {
    setActiveTab(tab)
    setTimeout(() => document.getElementById('store-tabs')?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  async function refreshProfile() {
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', profile.id)
      .single()
    if (!error && data) setProfile(data)
    return data
  }

  // Ask Stripe directly rather than waiting on the account.updated webhook
  // to land — the webhook can be delayed, missed, or (if it's ever
  // unsubscribed in the Stripe dashboard) never arrive at all, which used
  // to leave sellers stuck looking "not connected" indefinitely even after
  // finishing onboarding. This calls stripe-account-status, which reads
  // live from Stripe and updates profiles itself, then we just reload.
  async function pollProfileUntilReady() {
    setCheckingStripe(true)
    for (let attempt = 0; attempt < 8; attempt++) {
      await refreshStripeStatusOnce()
      const data = await refreshProfile()
      if (data?.stripe_charges_enabled && data?.stripe_payouts_enabled) { setCheckingStripe(false); return }
      await new Promise(r => setTimeout(r, 2500))
    }
    setCheckingStripe(false)
  }

  async function refreshStripeStatusOnce() {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      await fetch('/.netlify/functions/stripe-account-status', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${session?.access_token}` }
      })
    } catch (err) {
      console.error('Stripe status refresh failed:', err.message)
    }
  }

  // Manual one-shot refresh for a seller who got stuck looking
  // "incomplete" before the live-status check existed — lets them fix it
  // themselves without redoing Stripe onboarding.
  async function handleManualStripeRefresh() {
    setCheckingStripe(true)
    await refreshStripeStatusOnce()
    await refreshProfile()
    setCheckingStripe(false)
  }

  async function fetchListings() {
    const { data, error } = await supabase
      .from('listings')
      .select('*')
      .eq('seller_id', profile.id)
      .order('created_at', { ascending: false })
    if (!error) setListings(data)
    setLoading(false)
  }

  async function fetchSales() {
    const { data, error } = await supabase
      .from('purchases')
      .select('*, listings(title, sport, category, thumbnail_url)')
      .eq('seller_id', profile.id)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
    if (!error) setSales(data)
  }

  async function deleteListing(id) {
    if (!confirm('Delete this listing?')) return
    const { error } = await supabase.from('listings').delete().eq('id', id)
    if (error) { alert('Delete failed: ' + error.message); return }
    setListings(prev => prev.filter(l => l.id !== id))
    listingsChanged()
  }

  // "Sell" in the top bar opens the form, even when you're already here
  const asked = searchParams.get('new') === '1'
  const doneAsking = () => setSearchParams(prev => { prev.delete('new'); return prev }, { replace: true })
  useEffect(() => {
    if (!asked) return
    if (showForm && editListing && !window.confirm('Stop editing this listing? Changes you have not saved will be lost.')) return doneAsking()
    openForm()
  }, [asked])

  function openForm(listing = null) {
    setEditListing(listing)
    setNotice(null)
    setShowForm(true)
    window.scrollTo(0, 0)
  }

  // Back to the listings, which is where they came from
  function closeForm({ kept } = {}) {
    setShowForm(false)
    if (asked) doneAsking()
    setActiveTab('listings')
    setNotice(kept ? 'We saved what you typed. Tap "New Listing" when you want to finish it.' : null)
    setTimeout(() => document.getElementById('store-tabs')?.scrollIntoView(), 0)
  }

  function handleSaved({ created, update }) {
    setShowForm(false)
    if (asked) doneAsking()
    setActiveTab('listings')
    setNotice(null)
    if (created) window.scrollTo(0, 0)
    else setTimeout(() => document.getElementById('store-tabs')?.scrollIntoView(), 0)
    if (created && !profile?.founding_number) refreshProfile().then(p => setNewFounder(p?.founding_number || null))
    if (created && created.price > 0 && !canSell) setNeedsStripe(created)
    fetchListings()
    listingsChanged()
    // Only offer to share something people can already open
    if (created && (created.price === 0 || canSell)) setSharing({ listing: created, justPublished: true })
    if (update?.failed) setNotice('Your new file is saved, but we could not tell past buyers.')
    else if (update?.tooSoon) setNotice("Your new file is saved. You told buyers about an update today, so we didn't alert them again.")
    else if (!created && !update) setNotice('Your changes are saved.')
    else if (update) setNotice(update.notified ? `Your new file is saved, and ${update.notified} past ${update.notified === 1 ? 'buyer was' : 'buyers were'} told.` : 'Your new file is saved.')
  }

  async function handleConnectStripe() {
    setStripeLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/.netlify/functions/stripe-connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({ userId: user.id, returnUrl: window.location.origin })
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      window.location.href = data.url
    } catch (err) {
      alert(err.message)
    }
    setStripeLoading(false)
  }

  async function handleDisconnectStripe() {
    if (!confirm('Are you sure you want to disconnect Stripe? You won\'t be able to receive payouts until you reconnect.')) return
    setDisconnectLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/.netlify/functions/stripe-disconnect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({ userId: user.id })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Disconnect failed')
      setProfile(prev => ({ ...prev, stripe_account_id: null, stripe_charges_enabled: false, stripe_payouts_enabled: false }))
      setStripeStatus(null)
    } catch (err) {
      alert('Failed to disconnect Stripe: ' + err.message)
    }
    setDisconnectLoading(false)
  }

  async function handleSignOut() {
    await signOut()
    navigate('/auth')
  }

  const stripeConnected = !!profile?.stripe_account_id
  const stripeFullyActive = stripeConnected && profile?.stripe_charges_enabled && profile?.stripe_payouts_enabled
  const stripeIncomplete = stripeConnected && !stripeFullyActive
  const canSell = !!profile?.stripe_charges_enabled
  const hiddenCount = canSell ? 0 : listings.filter(l => l.price > 0).length
  const orderCount = new Set(sales.map(s => s.stripe_session_id || s.id)).size // a bundle is one order
  const totalEarnings = sales.reduce((sum, s) => sum + Number(s.amount_seller), 0)

  return (
    <div className="page-body cream-page">
      <SiteNav active="seller" />

      <div className="dash-header">
        <h1>My <em>Store</em></h1>
        <p>{canSell ? 'Your store is open.' : 'Post your resources and get paid when coaches buy them.'} <Link to={coachPath(profile)}>See your public page</Link></p>
      </div>

      {/* While someone is posting or editing, that's the only thing on the page */}
      {showForm && loading && <div className="dash-body"><p className="muted">Loading...</p></div>}
      {showForm && !loading && (
        <div className="dash-body">
          <ListingForm key={editListing?.id || 'new'} listing={editListing} listings={listings} onSave={handleSaved} onCancel={closeForm} />
        </div>
      )}

      {!showForm && <div className="dash-body">

        {newFounder && (
          <div className="cpc-card founder-news" role="status">
            <h2>You're Founding Coach No. {newFounder}</h2>
            <p>You're one of the first 100 coaches to post here. The badge is on your page for good. <Link className="text-link" to="/founding">See who else is in</Link></p>
          </div>
        )}

        {needsStripe && (
          <div className="cpc-card one-step-left" role="status">
            <h2>Saved. One step left.</h2>
            <p><strong>{needsStripe.title}</strong> shows up for buyers as soon as you connect a bank account. We use Stripe for this. They'll ask for your name, address, date of birth and bank details, so they know where to send your money.</p>
            <div className="post-buttons">
              <button className="btn btn-green" onClick={handleConnectStripe} disabled={stripeLoading}>{stripeLoading ? 'Opening Stripe...' : 'Connect My Bank'}</button>
              <button className="btn btn-ghost-dark" onClick={() => setNeedsStripe(null)}>Do It Later</button>
            </div>
          </div>
        )}

        {!needsStripe && !stripeConnected && hiddenCount > 0 && (
          <div className="cpc-card" style={{ padding: '1.5rem', marginBottom: '2rem', borderColor: 'var(--navy)', background: 'var(--yellow-dim)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.1rem', textTransform: 'uppercase', marginBottom: '4px', color: 'var(--navy)' }}>
                {`${hiddenCount} paid listing${hiddenCount > 1 ? 's are' : ' is'} hidden. Connect your bank to show ${hiddenCount > 1 ? 'them' : 'it'}.`}
              </div>
              <p style={{ color: 'var(--muted-on-cream)', fontSize: '.88rem' }}>Buyers can see paid listings once you have a way to get paid. We use Stripe to send your money. Free listings show right away.</p>
            </div>
            <button className="btn btn-green" onClick={handleConnectStripe} disabled={stripeLoading}>
              {stripeLoading ? 'Opening Stripe...' : 'Connect My Bank'}
            </button>
          </div>
        )}

        {!needsStripe && stripeIncomplete && (
          <div style={{ background: 'rgba(180,120,10,0.08)', border: '1px solid rgba(180,120,10,0.35)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', color: '#8a5a09', marginBottom: '4px' }}>⚠ Stripe Setup Incomplete</div>
              <p style={{ color: 'var(--muted-on-cream)', fontSize: '.875rem', margin: 0 }}>
                {checkingStripe ? (
                  'Just finished with Stripe? Checking your status now — this can take a few seconds…'
                ) : (
                  <>
                    Your Stripe account isn't fully set up yet.{' '}
                    {!profile?.stripe_charges_enabled && 'Charges are not enabled. '}
                    {!profile?.stripe_payouts_enabled && 'Payouts are not enabled. '}
                    {hiddenCount > 0
                      ? `Your ${hiddenCount} paid listing${hiddenCount > 1 ? 's' : ''} will stay hidden from the marketplace until you finish.`
                      : 'Finish setup to start receiving payments.'}
                  </>
                )}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-ghost-dark" style={{ whiteSpace: 'nowrap' }} onClick={handleManualStripeRefresh} disabled={stripeLoading || checkingStripe}>
                {checkingStripe ? 'Checking...' : 'Refresh Status'}
              </button>
              <button className="btn" style={{ background: '#8a5a09', color: '#fff', border: '1.5px solid #8a5a09', whiteSpace: 'nowrap' }} onClick={handleConnectStripe} disabled={stripeLoading || checkingStripe}>
                {checkingStripe ? 'Checking...' : stripeLoading ? 'Loading...' : 'Finish Setup'}
              </button>
            </div>
          </div>
        )}

        {stripeFullyActive && stripeStatus === 'success' && (
          <div style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', color: 'var(--navy)', fontWeight: 600, fontSize: '.9rem' }}>
            Stripe connected! Buyers can now purchase your listings.
          </div>
        )}

        {!stripeFullyActive && stripeStatus === 'success' && (
          <div style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', color: 'var(--navy)', fontWeight: 600, fontSize: '.9rem' }}>
            {checkingStripe
              ? 'Stripe received your info — confirming your account is fully active…'
              : "Stripe received your info, but your account isn't fully active yet. This can take Stripe a little time to finish — check back shortly, or see the notice below for what's still needed."}
          </div>
        )}

        {stripeStatus === 'refresh' && (
          <div style={{ background: 'rgba(185,28,28,0.06)', border: '1px solid rgba(185,28,28,0.3)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', color: '#b91c1c', fontWeight: 600, fontSize: '.9rem' }}>
            Stripe connection incomplete. Please try again.
          </div>
        )}

        {!loading && !needsStripe && (stripeConnected || !hiddenCount) && <SellerCompleteness profile={profile} listings={listings} onConnectStripe={handleConnectStripe} onPage={() => openTab('page')} onNewListing={() => openForm()} />}

        <dl className="store-stats">
          <div><dt>You've earned</dt><dd>${totalEarnings.toFixed(2)}</dd></div>
          <div><dt>Orders</dt><dd>{orderCount}</dd></div>
          <div><dt>Listings</dt><dd>{listings.length}</dd></div>
        </dl>


        <div className="store-tabs" id="store-tabs" role="group" aria-label="Store sections">
          {[['listings', `Listings (${listings.length})`], ['sales', `Sales (${orderCount})`], ['offers', 'Bundles & Codes'], ['page', 'Your Page']].map(([key, label]) => (
            <button key={key} type="button" aria-pressed={activeTab === key} onClick={() => setActiveTab(key)}>{label}</button>
          ))}
        </div>

        {activeTab === 'listings' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
              <h2 className="card-title" id="your-listings">Your listings</h2>
              <button className="btn btn-green" onClick={() => openForm()}>+ New Listing</button>
            </div>
            {!loading && <AddPreviews listings={listings} onDone={done => { setListings(prev => prev.map(l => done[l.id] ? { ...l, ...done[l.id] } : l)); if (Object.keys(done).length) listingsChanged() }} />}
            {notice && <p role="status" className="request-note" style={{ marginBottom: '1.25rem', fontWeight: 600 }}>{notice}</p>}
            {loading ? (
              <p className="muted">Loading...</p>
            ) : listings.length === 0 ? (
              <EmptyState message="No listings yet." cta="Upload a Resource" onAction={() => openForm()} />
            ) : (
              <div className="dash-grid">
                {listings.map(listing => (
                  <div key={listing.id} className="cpc-card" style={{ padding: '1.25rem' }}>
                    <div className="store-cover"><Cover listing={listing} /></div>
                    <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.05rem', marginBottom: '4px', color: 'var(--navy)' }}>{listing.title}</div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      <span className="tag">{listing.sport}</span>
                      <span className="tag">{listing.category}</span>
                    </div>
                    {!listing.highlights?.ages?.length && (
                      <button type="button" className="link-button" style={{ textAlign: 'left' }} onClick={() => openForm(listing)}>Add ages so youth coaches can find it</button>
                    )}
                    {listing.price > 0 && !canSell && (
                      <p style={{ color: '#8a5a09', fontSize: '.875rem', fontWeight: 700, marginBottom: '8px' }}>⚠ Hidden until you connect your bank</p>
                    )}
                    <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.05rem', marginBottom: '1rem' }}>
                      {listing.price === 0 ? 'Free' : '$' + Number(listing.price).toFixed(2)}
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn btn-ghost-dark" style={{ flex: 1, padding: '8px', fontSize: '.875rem', justifyContent: 'center' }} onClick={() => openForm(listing)}>Edit</button>
                      {(listing.price === 0 || canSell) && <button className="btn btn-ghost-dark" style={{ flex: 1, padding: '8px', fontSize: '.875rem', justifyContent: 'center' }} onClick={() => setSharing({ listing })}>Share</button>}
                      <button className="btn" style={{ flex: 1, padding: '8px', fontSize: '.875rem', justifyContent: 'center', background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c' }} onClick={() => deleteListing(listing.id)}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'listings' && <div style={{ marginTop: '2rem' }}><OpenRequests sports={listings.map(l => l.sport)} /></div>}

        {activeTab === 'page' && (
          <>
            <BioEditor profile={profile} setProfile={setProfile} />
            <HandleEditor />
            <StorefrontEditor profile={profile} listings={listings} setProfile={setProfile} />
            {stripeFullyActive && (
              <div style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ color: 'var(--navy)', fontWeight: 600, fontSize: '.9rem' }}>✓ Stripe connected — payouts active</div>
                <button className="btn" style={{ background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c', fontSize: '.875rem', padding: '6px 14px' }} onClick={handleDisconnectStripe} disabled={disconnectLoading}>
                  {disconnectLoading ? 'Disconnecting...' : 'Disconnect Stripe'}
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'offers' && <SellerOffers listings={listings} sales={sales} canSell={canSell} />}

        {activeTab === 'sales' && (
          <>
            <RevenueChart sales={sales} />
            <div className="section-label" style={{ marginBottom: '1rem' }}>Recent Sales</div>
            {sales.length === 0 ? (
              <EmptyState message="No sales yet. Share your listings to start earning!" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {sales.map(sale => (
                  <div key={sale.id} className="cpc-card order-row">
                    <div className="row-cover"><Cover listing={sale.listings || {}} /></div>
                    <div className="order-what">
                      <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.25, marginBottom: '6px', color: 'var(--navy)' }}>{sale.listings?.title}</div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span className="tag">{sale.listings?.sport}</span>
                        <span className="tag">{sale.listings?.category}</span>
                        {sale.quantity > 1 && <span className="tag">{sale.quantity} copies</span>}
                        {sale.license === 'team' && <span className="tag">Team license</span>}
                        {sale.bundle_title && <span className="tag">Bundle: {sale.bundle_title}</span>}
                        {sale.discount_code && <span className="tag">{sale.discount_code}</span>}
                      </div>
                      <div className="muted" style={{ fontSize: '.875rem' }}>{new Date(sale.created_at).toLocaleDateString()}</div>
                    </div>
                    <div className="order-end money">
                      <div style={{ color: '#1a7a3e', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.2rem' }}>+${Number(sale.amount_seller).toFixed(2)}</div>
                      <div className="muted" style={{ fontSize: '.875rem' }}>of ${Number(sale.amount_total).toFixed(2)} total</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>}
      {sharing && <ShareGraphic listing={sharing.listing} justPublished={sharing.justPublished} sellerName={profile?.full_name} onClose={() => setSharing(null)} />}
    </div>
  )
}
