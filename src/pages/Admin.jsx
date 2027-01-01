import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { listingsChanged } from '../lib/listings'
import { supabase } from '../lib/supabase'
import { PROFILE_COLUMNS } from '../lib/profileColumns'
import SiteNav from '../components/SiteNav'
import { ListingPlaceholder } from '../components/BrandMarks'
import ErrorState from '../components/ErrorState'
import AdminTraffic from '../components/AdminTraffic'
import AdminGrowth from '../components/AdminGrowth'
import AdminEmails from '../components/AdminEmails'
import AdminSite from '../components/AdminSite'

export default function Admin() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('sales')
  const [users, setUsers] = useState([])
  const [listings, setListings] = useState([])
  const [purchases, setPurchases] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)
  const [updateFailed, setUpdateFailed] = useState(false)

  useEffect(() => {
    if (profile && !profile.is_admin) navigate('/dashboard')
    if (profile?.is_admin) fetchAll()
  }, [profile])

  // Keeps the page current while it's open: a new or changed order refreshes
  // it right away, and everything else is refreshed every 30 seconds.
  useEffect(() => {
    if (!profile?.is_admin) return

    const refresh = () => { if (!document.hidden) fetchAll({ background: true }) }
    const timer = setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    const channel = supabase
      .channel('admin-purchases')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'purchases' }, refresh)
      .subscribe()

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      supabase.removeChannel(channel)
    }
  }, [profile?.is_admin])

  // A failed background refresh keeps the numbers already on screen and says
  // so, instead of replacing the page with an error.
  async function fetchAll({ background = false } = {}) {
    if (!background) setFetchError(false)
    const [usersRes, listingsRes, purchasesRes, reportsRes] = await Promise.all([
      // Admin is internal-only, so full pagination UI is overkill — but the
      // queries were unbounded, which would get slow (and eventually hit
      // Supabase's default row cap) as the platform grows. Bounding each to
      // the most recent 1000 rows keeps this fast without adding UI.
      supabase.from('profiles').select(PROFILE_COLUMNS).order('created_at', { ascending: false }).limit(1000),
      supabase.from('listings').select('*, profiles(full_name)').order('created_at', { ascending: false }).limit(1000),
      supabase.from('purchases').select('*, listings(title, price), profiles!purchases_buyer_id_fkey(full_name)').order('created_at', { ascending: false }).limit(1000),
      supabase.from('reports').select('*, reporter:profiles!reports_reporter_id_fkey(full_name), reported:profiles!reports_reported_user_id_fkey(full_name)').order('created_at', { ascending: false }).limit(1000)
    ])

    if (usersRes.error || listingsRes.error || purchasesRes.error || reportsRes.error) {
      if (background) setUpdateFailed(true)
      else setFetchError(true)
      setLoading(false)
      return
    }

    // Emails come from an admin-only database function. If it fails, the
    // rest of the page still loads, just without emails.
    const { data: emailRows, error: emailError } = await supabase.rpc('admin_user_emails')
    if (emailError) console.error('Could not load user emails:', emailError.message)
    const emailById = new Map((emailRows || []).map(r => [r.id, r.email]))

    const usersData = (usersRes.data || []).map(u => ({ ...u, email: emailById.get(u.id) }))
    const listingsData = listingsRes.data || []
    const purchasesData = purchasesRes.data || []
    const reportsData = reportsRes.data || []

    setUsers(usersData)
    setListings(listingsData)
    setPurchases(purchasesData)
    setReports(reportsData)
    setLastUpdated(new Date())
    setUpdateFailed(false)
    setFetchError(false)

    setLoading(false)
  }

  async function deleteListing(id) {
    if (!confirm('Delete this listing? This cannot be undone.')) return
    const { error } = await supabase.from('listings').delete().eq('id', id)
    if (error) { alert('Delete failed: ' + error.message); return }
    setListings(prev => prev.filter(l => l.id !== id))
    listingsChanged()
  }

  async function callAdminFunction(name, body) {
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch(`/.netlify/functions/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token}` },
      body: JSON.stringify(body || {}),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Something went wrong')
    return data
  }

  async function sendTestAlert() {
    try {
      const { sentTo } = await callAdminFunction('test-alert')
      alert('Test alert sent to ' + sentTo.join(' and '))
    } catch (err) {
      alert('The test alert failed: ' + err.message)
    }
  }

  async function deleteProfile(id) {
    if (!confirm('Delete this account? This removes their login, profile and listings, and cannot be undone.')) return
    try {
      await callAdminFunction('admin-delete-user', { userId: id })
      setUsers(prev => prev.filter(u => u.id !== id))
      setListings(prev => prev.filter(l => l.seller_id !== id))
      listingsChanged()
    } catch (err) {
      alert(err.message)
    }
  }

  async function toggleAdmin(userId, currentValue) {
    await supabase.from('profiles').update({ is_admin: !currentValue }).eq('id', userId)
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_admin: !currentValue } : u))
  }

  async function toggleVerified(userId, currentValue) {
    const { error } = await supabase.from('profiles').update({ verified: !currentValue }).eq('id', userId)
    if (error) { alert('That did not save: ' + error.message); return }
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, verified: !currentValue } : u))
    listingsChanged()
  }

  const [disconnectingId, setDisconnectingId] = useState(null)

  // Reuses the same stripe-disconnect function sellers use on themselves
  // (SellerDashboard's handleDisconnectStripe) — it now also accepts an
  // admin caller acting on someone else's account, so there's no separate
  // Stripe integration to maintain here.
  async function disconnectSellerStripe(userId, name) {
    if (!confirm(`Disconnect ${name || 'this seller'}'s Stripe account? They won't be able to receive payouts until they reconnect.`)) return
    setDisconnectingId(userId)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/.netlify/functions/stripe-disconnect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({ userId })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Disconnect failed')
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, stripe_account_id: null, stripe_charges_enabled: false, stripe_payouts_enabled: false } : u))
      listingsChanged()
    } catch (err) {
      alert('Failed to disconnect Stripe: ' + err.message)
    }
    setDisconnectingId(null)
  }

  async function dismissReport(reportId) {
    await supabase.from('reports').update({ status: 'dismissed' }).eq('id', reportId)
    setReports(prev => prev.map(r => r.id === reportId ? { ...r, status: 'dismissed' } : r))
  }

  async function deleteReportedContent(report) {
    if (!confirm(`Delete this ${report.content_type} and mark the report resolved? This cannot be undone.`)) return

    const tableByType = { post: 'posts', listing: 'listings', message: 'messages', comment: 'listing_comments', request: 'resource_requests', reply: 'request_replies' }
    const table = tableByType[report.content_type]
    if (table) {
      await supabase.from(table).delete().eq('id', report.content_id)
    }
    await supabase.from('reports').update({ status: 'resolved' }).eq('id', report.id)
    setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: 'resolved' } : r))
    if (report.content_type === 'listing') {
      setListings(prev => prev.filter(l => l.id !== report.content_id))
      listingsChanged()
    }
  }

  async function handleSignOut() {
    await signOut()
    navigate('/auth')
  }

  if (loading || !profile?.is_admin) return <div className="page-body cream-page" style={{ padding: '4rem 5%' }}><span className="muted">Loading...</span></div>
  if (fetchError) return (
    <div className="page-body">
      <SiteNav active="admin" />
      <div style={{ padding: '4rem 5%' }}>
        <ErrorState message="We couldn't load the admin dashboard right now." onRetry={() => fetchAll()} dark />
      </div>
    </div>
  )

  const tabStyle = (tab) => ({
    padding: '8px 20px', borderRadius: '6px', border: 'none', cursor: 'pointer',
    fontFamily: 'var(--font-body)', fontSize: '.9rem', fontWeight: 500,
    transition: 'all .2s',
    background: activeTab === tab ? 'var(--navy)' : 'transparent',
    color: activeTab === tab ? 'var(--yellow)' : 'var(--muted-on-cream)'
  })

  const completedPurchases = purchases.filter(p => p.status === 'completed')
  // Give the email a few minutes before calling it a problem
  const undelivered = completedPurchases.filter(p => p.delivery_status === 'pending' && Date.now() - new Date(p.created_at) > 5 * 60000)
  const pendingReports = reports.filter(r => r.status === 'pending')

  // Derived directly from the live users/listings/purchases state on every
  // render, instead of a separate `stats` state that was only ever
  // computed once in fetchAll() — deleting a listing/user or toggling
  // verified previously left these numbers stale until a full page
  // reload, since none of those actions recomputed them.
  const sellers = users.filter(u => u.role === 'seller' || u.role === 'both')
  const buyers = users.filter(u => u.role === 'buyer' || u.role === 'both')
  const verifiedSellers = users.filter(u => u.verified)
  const totalRevenue = completedPurchases.reduce((sum, p) => sum + Number(p.amount_platform), 0)
  // A bundle has a row for each file but is one sale
  const totalSales = new Set(completedPurchases.map(p => p.stripe_session_id || p.id)).size
  const now = new Date()
  const revenueThisMonth = completedPurchases
    .filter(p => {
      const d = new Date(p.created_at)
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    })
    .reduce((sum, p) => sum + Number(p.amount_platform), 0)
  const stats = {
    totalUsers: users.length,
    totalListings: listings.length,
    totalRevenue,
    totalSales,
    totalSellers: sellers.length,
    totalBuyers: buyers.length,
    verifiedSellers: verifiedSellers.length,
    avgOrderValue: totalSales > 0 ? completedPurchases.reduce((sum, p) => sum + Number(p.amount_total), 0) / totalSales : 0
  }

  const filteredUsers = users.filter(u =>
    !search || u.full_name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())
  )
  const filteredListings = listings.filter(l =>
    !search || l.title?.toLowerCase().includes(search.toLowerCase()) || l.profiles?.full_name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="page-body cream-page">
      <SiteNav active="admin" />

      <div className="dash-header">
        <h1>Admin <em>Dashboard</em></h1>
        <p>Manage users, listings, and platform revenue.</p>
        {lastUpdated && (
          <p role="status" style={{ fontSize: '.875rem', marginTop: '6px' }}>
            {updateFailed
              ? `⚠️ Couldn't refresh. Showing numbers from ${lastUpdated.toLocaleTimeString()}.`
              : `● Live · updated ${lastUpdated.toLocaleTimeString()}`}
          </p>
        )}
      </div>

      <div className="dash-body">

        {/* Stats Row 1 */}
        <div className="admin-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Total Users</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>{stats.totalUsers}</div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>{stats.totalSellers} sellers · {stats.totalBuyers} buyers</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Total Listings</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>{stats.totalListings}</div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>{listings.filter(l => l.price === 0).length} free · {listings.filter(l => l.price > 0).length} paid</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Total Sales</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>{stats.totalSales}</div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>avg ${stats.avgOrderValue.toFixed(2)} / order</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Platform Revenue</div>
            <div style={{ color: 'var(--navy)', background: 'var(--yellow)', display: 'inline-block', padding: '0 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>${stats.totalRevenue.toFixed(2)}</div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>${revenueThisMonth.toFixed(2)} this month · before Stripe fees</div>
          </div>
        </div>

        {/* Stats Row 2 */}
        <div className="admin-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Verified Sellers</div>
            <div style={{ color: 'var(--navy)', background: 'var(--yellow)', display: 'inline-block', padding: '0 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>{stats.verifiedSellers}</div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>of {stats.totalSellers} sellers</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Stripe Connected</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>
              {users.filter(u => u.stripe_account_id).length}
            </div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>sellers with Stripe</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Listings w/ Thumbnail</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>
              {listings.filter(l => l.thumbnail_url).length}
            </div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>of {stats.totalListings} total</div>
          </div>
          <div className="cpc-card" style={{ padding: '1.25rem' }}>
            <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>Gross Volume</div>
            <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>
              ${completedPurchases.reduce((sum, p) => sum + Number(p.amount_total), 0).toFixed(2)}
            </div>
            <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>total buyer spend</div>
          </div>
        </div>

        {/* Search */}
        <input
          className="form-input"
          placeholder="Search users or listings..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ marginBottom: '1.5rem', maxWidth: '400px' }}
        />

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '4px', background: 'var(--cream-card)', border: '1.5px solid var(--border-on-cream)', borderRadius: '8px', padding: '4px', marginBottom: '1.5rem', width: 'fit-content', maxWidth: '100%', flexWrap: 'wrap' }}>
          <button onClick={() => setActiveTab('users')} style={tabStyle('users')}>Users ({filteredUsers.length})</button>
          <button onClick={() => setActiveTab('listings')} style={tabStyle('listings')}>Listings ({filteredListings.length})</button>
          <button onClick={() => setActiveTab('sales')} style={tabStyle('sales')}>Sales ({totalSales})</button>
          <button onClick={() => setActiveTab('traffic')} style={tabStyle('traffic')}>Traffic</button>
          <button onClick={() => setActiveTab('growth')} style={tabStyle('growth')}>Growth</button>
          <button onClick={() => setActiveTab('emails')} style={tabStyle('emails')}>Emails</button>
          <button onClick={() => setActiveTab('site')} style={tabStyle('site')}>Site</button>
          <button onClick={() => setActiveTab('moderation')} style={{ ...tabStyle('moderation'), position: 'relative' }}>
            Moderation ({pendingReports.length})
            {pendingReports.length > 0 && activeTab !== 'moderation' && (
              <span style={{ position: 'absolute', top: '-4px', right: '-4px', width: '9px', height: '9px', borderRadius: '50%', background: '#b91c1c' }} />
            )}
          </button>
        </div>

        {activeTab === 'traffic' && <AdminTraffic />}
        {activeTab === 'growth' && <AdminGrowth />}
        {activeTab === 'emails' && <AdminEmails />}
        {activeTab === 'site' && <AdminSite />}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
            {filteredUsers.map(u => (
              <div key={u.id} className="cpc-card" style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'var(--navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '.875rem', color: 'var(--yellow)', flexShrink: 0 }}>
                  {u.full_name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                    <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', color: 'var(--navy)' }}>{u.full_name}</div>
                    {u.verified && (
                      <span style={{ background: 'var(--yellow)', border: '1px solid var(--navy)', color: 'var(--navy)', fontSize: '.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '100px', letterSpacing: '.05em' }}>✓ VERIFIED</span>
                    )}
                    {u.is_admin && (
                      <span style={{ background: 'rgba(180,120,10,0.1)', border: '1px solid rgba(180,120,10,0.4)', color: '#8a5a09', fontSize: '.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '100px', letterSpacing: '.05em' }}>ADMIN</span>
                    )}
                  </div>
                  <div className="muted" style={{ fontSize: '.875rem' }}>
                    {u.email} · {u.role} · joined {new Date(u.created_at).toLocaleDateString()}
                    {u.stripe_account_id && <span style={{ color: '#1a7a3e', fontWeight: 600, marginLeft: '8px' }}>· Stripe connected</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost-dark" style={{ padding: '5px 12px', fontSize: '.875rem' }} onClick={() => navigate('/coach/' + u.id)}>
                    View
                  </button>
                  <button
                    className="btn"
                    style={{ padding: '5px 12px', fontSize: '.75rem', border: '1.5px solid', borderColor: u.verified ? 'var(--navy)' : 'var(--border-on-cream)', background: u.verified ? 'var(--yellow)' : 'transparent', color: 'var(--navy)' }}
                    onClick={() => toggleVerified(u.id, u.verified)}
                  >
                    {u.verified ? '✓ Verified' : 'Verify'}
                  </button>
                  <button
                    className="btn"
                    style={{ padding: '5px 12px', fontSize: '.875rem', border: '1.5px solid', borderColor: u.is_admin ? '#8a5a09' : 'var(--border-on-cream)', background: u.is_admin ? 'rgba(180,120,10,0.1)' : 'transparent', color: u.is_admin ? '#8a5a09' : 'var(--muted-on-cream)' }}
                    onClick={() => toggleAdmin(u.id, u.is_admin)}
                  >
                    {u.is_admin ? 'Remove Admin' : 'Make Admin'}
                  </button>
                  {u.stripe_account_id && (
                    <button
                      className="btn"
                      style={{ padding: '5px 12px', fontSize: '.875rem', background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c' }}
                      disabled={disconnectingId === u.id}
                      onClick={() => disconnectSellerStripe(u.id, u.full_name)}
                    >
                      {disconnectingId === u.id ? 'Disconnecting...' : 'Disconnect Stripe'}
                    </button>
                  )}
                  {u.id !== user.id && (
                    <button
                      className="btn"
                      style={{ padding: '5px 12px', fontSize: '.875rem', background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c' }}
                      onClick={() => deleteProfile(u.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Listings Tab */}
        {activeTab === 'listings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
            {filteredListings.map(listing => (
              <div key={listing.id} className="cpc-card" style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                {listing.thumbnail_url ? (
                  <img src={listing.thumbnail_url} alt={listing.title} style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} loading="lazy" decoding="async" />
                ) : (
                  <ListingPlaceholder height={50} style={{ width: '50px' }} />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', marginBottom: '2px', color: 'var(--navy)' }}>{listing.title}</div>
                  <div className="muted" style={{ fontSize: '.875rem' }}>
                    by {listing.profiles?.full_name} · {listing.sport} · {listing.category} · {new Date(listing.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div style={{ color: listing.price === 0 ? 'var(--muted-on-cream)' : 'var(--navy)', background: listing.price === 0 ? 'transparent' : 'var(--yellow)', padding: listing.price === 0 ? '0' : '1px 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.1rem' }}>
                    {listing.price === 0 ? 'FREE' : '$' + Number(listing.price).toFixed(2)}
                  </div>
                  {!listing.thumbnail_url && (
                    <span style={{ fontSize: '.75rem', color: '#8a5a09', border: '1px solid rgba(180,120,10,0.35)', padding: '2px 8px', borderRadius: '100px' }}>No Thumbnail</span>
                  )}
                  <button className="btn btn-ghost-dark" style={{ padding: '5px 12px', fontSize: '.875rem' }} onClick={() => navigate('/listing/' + listing.id)}>View</button>
                  <button
                    className="btn"
                    style={{ padding: '5px 12px', fontSize: '.875rem', background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c' }}
                    onClick={() => deleteListing(listing.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Sales Tab */}
        {activeTab === 'sales' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
            <div className="muted" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', fontSize: '.875rem' }}>
              <span>{undelivered.length > 0 ? `⚠️ ${undelivered.length} download email${undelivered.length === 1 ? " hasn't" : "s haven't"} gone out` : 'You get an email if an order fails.'}</span>
              <button className="btn btn-ghost-dark" style={{ padding: '5px 12px', fontSize: '.875rem' }} onClick={sendTestAlert}>Send Test Alert</button>
            </div>
            {completedPurchases.length === 0 ? (
              <div className="cpc-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
                <p className="muted">No completed sales yet.</p>
              </div>
            ) : completedPurchases.map(purchase => (
              <div key={purchase.id} className="cpc-card" style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', marginBottom: '2px', color: 'var(--navy)' }}>{purchase.listings?.title || purchase.listing_title}</div>
                  <div className="muted" style={{ fontSize: '.875rem' }}>
                    Buyer: {purchase.profiles?.full_name || purchase.guest_email || 'Guest'} · {new Date(purchase.created_at).toLocaleDateString()}{purchase.quantity > 1 && ` · ${purchase.quantity} copies`}
                  </div>
                  {undelivered.includes(purchase) && <div style={{ color: '#b91c1c', fontSize: '.875rem', fontWeight: 700, marginTop: '4px' }}>⚠️ Download email not sent. Contact this buyer.</div>}
                </div>
                <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.1rem' }}>${Number(purchase.amount_total).toFixed(2)}</div>
                    <div className="muted" style={{ fontSize: '.875rem' }}>total</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: 'var(--navy)', background: 'var(--yellow)', padding: '1px 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.1rem' }}>${Number(purchase.amount_platform).toFixed(2)}</div>
                    <div className="muted" style={{ fontSize: '.875rem' }}>your cut</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="muted" style={{ fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.1rem' }}>${Number(purchase.amount_seller).toFixed(2)}</div>
                    <div className="muted" style={{ fontSize: '.875rem' }}>seller payout</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Moderation Tab */}
        {activeTab === 'moderation' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '.75rem' }}>
            {reports.length === 0 ? (
              <div className="cpc-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
                <p className="muted">No reports filed yet.</p>
              </div>
            ) : (
              [...pendingReports, ...reports.filter(r => r.status !== 'pending')].map(report => (
                <div key={report.id} className="cpc-card" style={{ padding: '1.25rem', opacity: report.status === 'pending' ? 1 : 0.55 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="tag" style={{ textTransform: 'uppercase' }}>{report.content_type}</span>
                      <span style={{
                        fontSize: '.75rem', fontWeight: 700, padding: '2px 8px', borderRadius: '100px', textTransform: 'uppercase',
                        background: report.status === 'pending' ? 'rgba(180,120,10,0.1)' : report.status === 'resolved' ? 'rgba(26,122,62,0.1)' : 'var(--cream-card)',
                        color: report.status === 'pending' ? '#8a5a09' : report.status === 'resolved' ? '#1a7a3e' : 'var(--muted-on-cream)',
                        border: report.status === 'pending' ? '1px solid rgba(180,120,10,0.35)' : report.status === 'resolved' ? '1px solid rgba(26,122,62,0.3)' : '1px solid var(--border-on-cream)'
                      }}>
                        {report.status}
                      </span>
                    </div>
                    <span className="muted" style={{ fontSize: '.875rem' }}>{new Date(report.created_at).toLocaleDateString()}</span>
                  </div>

                  <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.875rem', color: 'var(--navy)', marginBottom: '4px' }}>
                    Reason: {report.reason || '—'}
                  </div>
                  {report.content_snapshot && (
                    <div style={{ background: 'var(--cream-card)', border: '1px solid var(--border-on-cream)', borderRadius: '8px', padding: '10px 14px', margin: '8px 0', color: 'var(--navy)', fontSize: '.875rem', lineHeight: 1.5 }}>
                      "{report.content_snapshot}"
                    </div>
                  )}
                  <div className="muted" style={{ fontSize: '.875rem', marginBottom: report.status === 'pending' ? '12px' : 0 }}>
                    Reported by {report.reporter?.full_name || 'Unknown'}
                    {report.reported?.full_name && <> · About {report.reported.full_name}</>}
                  </div>

                  {report.status === 'pending' && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        className="btn"
                        style={{ padding: '6px 14px', fontSize: '.875rem', background: '#fff', color: '#b91c1c', border: '1.5px solid #b91c1c' }}
                        onClick={() => deleteReportedContent(report)}
                      >
                        Delete Content
                      </button>
                      <button className="btn btn-ghost-dark" style={{ padding: '6px 14px', fontSize: '.875rem' }} onClick={() => dismissReport(report.id)}>
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}