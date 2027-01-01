import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { openFile } from '../lib/download'
import SiteNav from '../components/SiteNav'
import LibraryTabs from '../components/LibraryTabs'
import Cover from '../components/Cover'
import { DrawnTile } from '../components/BrandMarks'

export default function Purchases() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [purchases, setPurchases] = useState([])
  const [loading, setLoading] = useState(true)
  const [waiting, setWaiting] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const [error, setError] = useState(null)
  const [updates, setUpdates] = useState(new Map())
  const justPurchased = searchParams.get('success') === 'true'

  useEffect(() => {
    waitForNewOrder()
    claimGuestPurchases()
  }, [])

  // Right after checkout, the order can take a few seconds to be saved
  async function waitForNewOrder() {
    const sessionId = searchParams.get('session_id')
    for (let attempt = 0; attempt < 8; attempt++) {
      const orders = await fetchPurchases()
      if (!sessionId || orders?.some(p => p.stripe_session_id === sessionId)) break
      setWaiting(true)
      await new Promise(r => setTimeout(r, 2000))
    }
    setWaiting(false)
  }

  // Links anything bought as a guest with this account's email, then reloads
  // the list if something was added. The server reads the account and email
  // from the login token.
  async function claimGuestPurchases() {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const res = await fetch('/.netlify/functions/claim-guest-purchases', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      })
      if (!res.ok) return
      const { claimed } = await res.json()
      if (claimed > 0) fetchPurchases()
    } catch (err) {
      console.error('Guest purchase claim failed:', err.message)
    }
  }

  async function fetchPurchases() {
    const { data, error } = await supabase
      .from('purchases')
      .select('*, listings(id, title, sport, category, file_url, file_name, thumbnail_url, price)')
      .eq('buyer_id', profile.id)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
    if (error) setError('We could not load your library. Refresh the page to try again.')
    else { setPurchases(data); fetchUpdates(data) }
    setLoading(false)
    return data
  }

  async function fetchUpdates(orders) {
    const ids = [...new Set(orders.map(o => o.listing_id).filter(Boolean))]
    if (!ids.length) return
    const { data } = await supabase.from('listing_updates').select('listing_id, note, updated_at').in('listing_id', ids)
    setUpdates(new Map((data || []).map(u => [u.listing_id, u])))
  }

  // A version added after they bought it
  function getUpdate(purchase) {
    const update = updates.get(purchase.listing_id)
    return update && new Date(update.updated_at) > new Date(purchase.created_at) ? update : null
  }

  // Use live listing data if available, fall back to snapshot
  function getTitle(purchase) { return purchase.listings?.title || purchase.listing_title || 'Deleted Resource' }
  function getSport(purchase) { return purchase.listings?.sport || purchase.listing_sport || null }
  function getCategory(purchase) { return purchase.listings?.category || purchase.listing_category || null }
  function getThumbnail(purchase) { return purchase.listings?.thumbnail_url || purchase.listing_thumbnail_url || null }
  function getFileName(purchase) { return purchase.listings?.file_name || purchase.listing_file_name || null }
  function getFileUrl(purchase) { return purchase.listings?.file_url || purchase.listing_file_url || null }

  async function handleDownload(purchase) {
    const fileUrl = getFileUrl(purchase)
    if (!fileUrl) { setError('File is no longer available.'); return }
    setDownloadingId(purchase.id)
    setError(null)
    try {
      await openFile(async () => {
        const { data, error } = await supabase.storage.from('listings-files').createSignedUrl(fileUrl, 300)
        if (error) throw error
        return data.signedUrl
      })
    } catch {
      setError('Could not open the file. Please try again.')
    }
    setDownloadingId(null)
  }

  async function handleSignOut() {
    await signOut()
    navigate('/auth')
  }

  return (
    <div className="page-body cream-page">
      <SiteNav active="purchases" />

      <div className="dash-header">
        <h1>My <em>Library</em></h1>
        <p>What you've bought and what you've saved for later.</p>
      </div>

      <div className="dash-body">
        <LibraryTabs on="bought" />
        {justPurchased && (
          <div style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.5rem', color: 'var(--navy)', fontWeight: 600, fontSize: '.9rem' }}>
            {waiting ? 'Payment received. Adding your resource to your library...' : 'Purchase successful! Your resource is ready to download below.'}
          </div>
        )}

        {error && <p className="auth-error" style={{ marginBottom: '1rem' }}>{error}</p>}

        {loading || (waiting && purchases.length === 0) ? (
          <p className="muted">Loading...</p>
        ) : purchases.length === 0 && error ? null : purchases.length === 0 ? (
          <div className="cpc-card" style={{ padding: '3rem', textAlign: 'center' }}>
            <DrawnTile mark="play" />
            <p className="muted" style={{ marginBottom: '1.5rem', fontSize: '1.05rem' }}>You haven't bought anything yet.</p>
            <button className="btn btn-green" onClick={() => navigate('/marketplace')}>Browse Resources</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {purchases.map(purchase => (
              <div key={purchase.id} className="cpc-card order-row">

                <div className="row-cover"><Cover listing={{ title: getTitle(purchase), sport: getSport(purchase), thumbnail_url: getThumbnail(purchase) }} /></div>

                <div className="order-what">
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', marginBottom: '6px' }}>
                    <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.25, color: 'var(--navy)' }}>
                      {getTitle(purchase)}
                    </div>
                    {purchase.license === 'team' && <span className="tag">Team license</span>}
                    {purchase.quantity > 1 && <span className="tag">{purchase.quantity} copies</span>}
                    {!purchase.listings && (
                      <span className="muted" style={{ fontSize: '.75rem', border: '1px solid var(--border-on-cream)', padding: '2px 6px', borderRadius: '100px' }}>Removed</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    {getSport(purchase) && <span className="tag">{getSport(purchase)}</span>}
                    {getCategory(purchase) && <span className="tag">{getCategory(purchase)}</span>}
                  </div>
                  <div className="muted" style={{ fontSize: '.875rem' }}>
                    {getFileName(purchase) && `${getFileName(purchase)} · `}Purchased {new Date(purchase.created_at).toLocaleDateString()}{purchase.bundle_title && `, in ${purchase.bundle_title}`}
                  </div>
                  {getUpdate(purchase) && (
                    <p style={{ color: 'var(--navy)', fontSize: '.875rem', marginTop: '8px', lineHeight: 1.5 }}>
                      <strong>New version, {new Date(getUpdate(purchase).updated_at).toLocaleDateString()}.</strong> {getUpdate(purchase).note || 'Download it again to get the latest file.'}
                    </p>
                  )}
                </div>

                <div className="order-end">
                  <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1rem' }}>
                    {Number(purchase.amount_total) === 0 ? (purchase.bundle_id ? 'Included' : 'Free') : `$${Number(purchase.amount_total).toFixed(2)}`}
                  </div>
                  <button
                    className="btn btn-green"
                    onClick={() => handleDownload(purchase)}
                    disabled={downloadingId === purchase.id || !getFileUrl(purchase)}
                  >
                    {downloadingId === purchase.id ? 'Opening...' : 'Download'}
                  </button>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}