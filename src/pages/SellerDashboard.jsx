import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { listingsChanged } from '../lib/listings'
import { supabase } from '../lib/supabase'
import { PROFILE_COLUMNS } from '../lib/profileColumns'
import ListingForm from '../components/ListingForm'
import Avatar from '../components/Avatar'
import SellerCompleteness from '../components/SellerCompleteness'
import StorefrontEditor from '../components/StorefrontEditor'
import RevenueChart from '../components/RevenueChart'
import SiteNav from '../components/SiteNav'
import { ListingPlaceholder } from '../components/BrandMarks'
import EmptyState from '../components/EmptyState'
import ShareGraphic from '../components/ShareGraphic'
import SellerOffers from '../components/SellerOffers'
import OpenRequests from '../components/OpenRequests'
import { compressImage } from '../lib/imageCompress'
import HandleEditor from '../components/HandleEditor'

function AvatarUploader({ profile, onUpdate }) {
  const [uploading, setUploading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(profile?.avatar_url || null)
  const [error, setError] = useState(null)

  const MAX_SIZE_MB = 5

  async function handleUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    setError(null)

    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, GIF, etc.).')
      e.target.value = ''
      return
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`Image must be under ${MAX_SIZE_MB}MB.`)
      e.target.value = ''
      return
    }

    setUploading(true)
    const compressed = await compressImage(file, { maxDimension: 500, quality: 0.85 })
    const ext = compressed.name.split('.').pop()
    const path = profile.id + '/avatar.' + ext
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, compressed, { upsert: true, cacheControl: '31536000' })
    if (!uploadError) {
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path)
      // The file name never changes, so the address has to, or browsers keep the old photo
      const bustUrl = publicUrl + '?t=' + Date.now()
      await supabase.from('profiles').update({ avatar_url: bustUrl }).eq('id', profile.id)
      setPreviewUrl(bustUrl)
      onUpdate(bustUrl)
    } else {
      setError('Upload failed. Please try again.')
    }
    setUploading(false)
  }

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <Avatar url={previewUrl} name={profile?.full_name} size={80} radius={16} />
        <div>
          <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.9rem', textTransform: 'uppercase', marginBottom: '6px', color: 'var(--navy)' }}>Profile Photo</div>
          <label style={{ cursor: 'pointer' }}>
            <span className="btn btn-ghost-dark" style={{ padding: '8px 16px', fontSize: '12px', pointerEvents: 'none' }}>
              {uploading ? 'Uploading...' : 'Upload Photo'}
            </span>
            <input type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
          </label>
          <div className="muted" style={{ fontSize: '.72rem', marginTop: '6px' }}>JPG, PNG, or GIF · up to {MAX_SIZE_MB}MB</div>
        </div>
      </div>
      {error && <p className="auth-error" style={{ marginTop: '8px', marginBottom: 0 }}>{error}</p>}
    </div>
  )
}

function BioEditor({ profile, setProfile }) {
  const [bio, setBio] = useState(profile?.bio || '')
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)

  const BIO_LIMIT = 250
  const charCount = bio.length
  const overLimit = charCount > BIO_LIMIT

  async function saveBio() {
    if (overLimit || charCount === 0) return
    setSaving(true)
    await supabase.from('profiles').update({ bio }).eq('id', profile.id)
    setSaving(false)
    setEditing(false)
  }

  return (
    <div className="cpc-card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
      <AvatarUploader
        profile={profile}
        onUpdate={(url) => setProfile(prev => ({ ...prev, avatar_url: url }))}
      />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: editing ? '1rem' : '0' }}>
        <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', color: 'var(--navy)' }}>Your Bio</div>
        <button className="btn btn-ghost-dark" style={{ padding: '6px 14px', fontSize: '12px' }} onClick={() => setEditing(!editing)}>
          {editing ? 'Cancel' : 'Edit'}
        </button>
      </div>
      {editing ? (
        <>
          <textarea
            className="form-input"
            value={bio}
            onChange={e => setBio(e.target.value.slice(0, BIO_LIMIT))}
            maxLength={BIO_LIMIT}
            rows={3}
            placeholder="Tell buyers about your coaching background, experience, and specialties..."
            style={{ resize: 'vertical', marginBottom: '0.5rem', borderColor: overLimit ? '#b91c1c' : undefined }}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '.78rem', color: overLimit ? '#b91c1c' : 'var(--muted-on-cream)' }}>
              {charCount}/{BIO_LIMIT} characters {overLimit && '— over limit'}
            </span>
          </div>
          <button className="btn btn-green" style={{ padding: '8px 20px', fontSize: '13px', opacity: overLimit ? 0.5 : 1 }} onClick={saveBio} disabled={saving || overLimit}>
            {saving ? 'Saving...' : 'Save Bio'}
          </button>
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
  const [searchParams] = useSearchParams()
  const [listings, setListings] = useState([])
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editListing, setEditListing] = useState(null)
  const [sharing, setSharing] = useState(null) // { listing, justPublished }
  const [notice, setNotice] = useState(null)
  const [stripeLoading, setStripeLoading] = useState(false)
  const [disconnectLoading, setDisconnectLoading] = useState(false)
  const [stripeStatus, setStripeStatus] = useState(null)
  const [checkingStripe, setCheckingStripe] = useState(false)
  const [activeTab, setActiveTab] = useState('listings')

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

  function handleSaved({ created, update }) {
    setShowForm(false)
    fetchListings()
    listingsChanged()
    // Only offer to share something people can already open
    if (created && (created.price === 0 || canSell)) setSharing({ listing: created, justPublished: true })
    if (update?.failed) setNotice('Your new file is saved, but we could not tell past buyers.')
    else if (update?.tooSoon) setNotice("Your new file is saved. You told buyers about an update today, so we didn't alert them again.")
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
  const totalRevenue = sales.reduce((sum, s) => sum + Number(s.amount_total), 0)

  return (
    <div className="page-body cream-page">
      <SiteNav active="seller" />

      <div className="dash-header">
        <div className="section-label">Seller Dashboard</div>
        <h1>Your <em>Store</em></h1>
        <p>Hello, {profile?.full_name} — manage your coaching materials below.</p>
      </div>

      <div className="dash-body">

        {!stripeConnected && (
          <div className="cpc-card" style={{ padding: '1.5rem', marginBottom: '2rem', borderColor: 'var(--navy)', background: 'var(--yellow-dim)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.1rem', textTransform: 'uppercase', marginBottom: '4px', color: 'var(--navy)' }}>
                {hiddenCount > 0
                  ? `${hiddenCount} paid listing${hiddenCount > 1 ? 's are' : ' is'} hidden. Connect Stripe to show ${hiddenCount > 1 ? 'them' : 'it'}.`
                  : 'Connect Stripe to sell your resources'}
              </div>
              <p style={{ color: 'var(--muted-on-cream)', fontSize: '.88rem' }}>Paid listings only show on the marketplace after you connect Stripe, which is how you get paid. Free listings show right away.</p>
            </div>
            <button className="btn btn-green" onClick={handleConnectStripe} disabled={stripeLoading}>
              {stripeLoading ? 'Connecting...' : 'Connect Stripe'}
            </button>
          </div>
        )}

        {stripeIncomplete && (
          <div style={{ background: 'rgba(180,120,10,0.08)', border: '1px solid rgba(180,120,10,0.35)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', color: '#8a5a09', marginBottom: '4px' }}>⚠ Stripe Setup Incomplete</div>
              <p style={{ color: 'var(--muted-on-cream)', fontSize: '.85rem', margin: 0 }}>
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

        {stripeFullyActive && (
          <div style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ color: 'var(--navy)', fontWeight: 600, fontSize: '.9rem' }}>✓ Stripe connected — payouts active</div>
            <button className="btn" style={{ background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c', fontSize: '12px', padding: '6px 14px' }} onClick={handleDisconnectStripe} disabled={disconnectLoading}>
              {disconnectLoading ? 'Disconnecting...' : 'Disconnect Stripe'}
            </button>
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

        <SellerCompleteness profile={profile} listings={listings} onConnectStripe={handleConnectStripe} />
        <BioEditor profile={profile} setProfile={setProfile} />
        <HandleEditor />
        <StorefrontEditor profile={profile} listings={listings} setProfile={setProfile} />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.72rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Total Earnings</div>
            <div style={{ color: 'var(--navy)', background: 'var(--yellow)', display: 'inline-block', padding: '0 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>${totalEarnings.toFixed(2)}</div>
            <div className="muted" style={{ fontSize: '.78rem', marginTop: '4px' }}>after platform fees</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.72rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Total Sales</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>{orderCount}</div>
            <div className="muted" style={{ fontSize: '.78rem', marginTop: '4px' }}>completed orders</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.72rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Gross Revenue</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>${totalRevenue.toFixed(2)}</div>
            <div className="muted" style={{ fontSize: '.78rem', marginTop: '4px' }}>before platform fees</div>
          </div>
        </div>

        <OpenRequests sports={listings.map(l => l.sport)} />

        <div style={{ display: 'flex', gap: '4px', background: 'var(--cream-card)', border: '1.5px solid var(--border-on-cream)', borderRadius: '8px', padding: '4px', marginBottom: '1.5rem', width: 'fit-content' }}>
          <button onClick={() => setActiveTab('listings')} style={{ padding: '8px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '.9rem', fontWeight: 500, transition: 'all .2s', background: activeTab === 'listings' ? 'var(--navy)' : 'transparent', color: activeTab === 'listings' ? 'var(--yellow)' : 'var(--muted-on-cream)' }}>
            Listings ({listings.length})
          </button>
          <button onClick={() => setActiveTab('sales')} style={{ padding: '8px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '.9rem', fontWeight: 500, transition: 'all .2s', background: activeTab === 'sales' ? 'var(--navy)' : 'transparent', color: activeTab === 'sales' ? 'var(--yellow)' : 'var(--muted-on-cream)' }}>
            Sales ({orderCount})
          </button>
          <button onClick={() => setActiveTab('offers')} style={{ padding: '8px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontSize: '.9rem', fontWeight: 500, transition: 'all .2s', background: activeTab === 'offers' ? 'var(--navy)' : 'transparent', color: activeTab === 'offers' ? 'var(--yellow)' : 'var(--muted-on-cream)' }}>
            Bundles & Codes
          </button>
        </div>

        {activeTab === 'listings' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
              <div className="section-label" style={{ margin: 0 }}>Your Listings</div>
              <button className="btn btn-green" onClick={() => { setEditListing(null); setShowForm(true) }}>+ New Listing</button>
            </div>
            {notice && <p role="status" className="request-note" style={{ marginBottom: '1.25rem', fontWeight: 600 }}>{notice}</p>}
            {showForm && (
              <ListingForm
                key={editListing?.id || 'new'}
                listing={editListing}
                onSave={handleSaved}
                onCancel={() => setShowForm(false)}
              />
            )}
            {loading ? (
              <p className="muted">Loading...</p>
            ) : listings.length === 0 ? (
              <EmptyState message="No listings yet." cta="Upload a Resource" onAction={() => setShowForm(true)} />
            ) : (
              <div className="dash-grid">
                {listings.map(listing => (
                  <div key={listing.id} className="cpc-card" style={{ padding: '1.25rem' }}>
                    {listing.thumbnail_url && (
                      <img src={listing.thumbnail_url} alt={listing.title} style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '8px', marginBottom: '1rem' }} loading="lazy" decoding="async" />
                    )}
                    <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.05rem', textTransform: 'uppercase', marginBottom: '4px', color: 'var(--navy)' }}>{listing.title}</div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      <span className="tag">{listing.sport}</span>
                      <span className="tag">{listing.category}</span>
                    </div>
                    {listing.price > 0 && !canSell && (
                      <p style={{ color: '#8a5a09', fontSize: '.8rem', fontWeight: 700, marginBottom: '8px' }}>⚠ Hidden until you connect Stripe</p>
                    )}
                    <div style={{ color: 'var(--navy)', background: 'var(--yellow)', display: 'inline-block', padding: '1px 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.05rem', marginBottom: '1rem' }}>
                      {listing.price === 0 ? 'FREE' : '$' + Number(listing.price).toFixed(2)}
                    </div>
                    {/\.pdf$/i.test(listing.file_name) && !listing.previews?.length && <p className="muted" style={{ fontSize: '.8rem', marginBottom: '8px' }}>No preview yet. Tap Edit to add one.</p>}
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn btn-ghost-dark" style={{ flex: 1, padding: '8px', fontSize: '13px', justifyContent: 'center' }} onClick={() => { setEditListing(listing); setNotice(null); setShowForm(true) }}>Edit</button>
                      {(listing.price === 0 || canSell) && <button className="btn btn-ghost-dark" style={{ flex: 1, padding: '8px', fontSize: '13px', justifyContent: 'center' }} onClick={() => setSharing({ listing })}>Share</button>}
                      <button className="btn" style={{ flex: 1, padding: '8px', fontSize: '13px', justifyContent: 'center', background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c' }} onClick={() => deleteListing(listing.id)}>Delete</button>
                    </div>
                  </div>
                ))}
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
                  <div key={sale.id} className="cpc-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
                    {sale.listings?.thumbnail_url ? (
                      <img src={sale.listings.thumbnail_url} alt={sale.listings.title} style={{ width: '70px', height: '70px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} loading="lazy" decoding="async" />
                    ) : (
                      <ListingPlaceholder height={70} style={{ width: '70px' }} />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', marginBottom: '4px', color: 'var(--navy)' }}>{sale.listings?.title}</div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span className="tag">{sale.listings?.sport}</span>
                        <span className="tag">{sale.listings?.category}</span>
                        {sale.quantity > 1 && <span className="tag">{sale.quantity} copies</span>}
                        {sale.license === 'team' && <span className="tag">Team license</span>}
                        {sale.bundle_title && <span className="tag">Bundle: {sale.bundle_title}</span>}
                        {sale.discount_code && <span className="tag">{sale.discount_code}</span>}
                      </div>
                      <div className="muted" style={{ fontSize: '.78rem' }}>{new Date(sale.created_at).toLocaleDateString()}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ color: '#1a7a3e', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.2rem' }}>+${Number(sale.amount_seller).toFixed(2)}</div>
                      <div className="muted" style={{ fontSize: '.75rem' }}>of ${Number(sale.amount_total).toFixed(2)} total</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {sharing && <ShareGraphic listing={sharing.listing} justPublished={sharing.justPublished} sellerName={profile?.full_name} onClose={() => setSharing(null)} />}
    </div>
  )
}
