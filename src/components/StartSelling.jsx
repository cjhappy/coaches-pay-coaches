import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import SiteNav from './SiteNav'

// What someone with a buyer account sees when they open My Store
export default function StartSelling() {
  const { setProfile } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  async function handleStart() {
    setSaving(true)
    setError(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/.netlify/functions/become-seller', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${session?.access_token}` },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.role) throw new Error(data.error)
      setProfile(prev => ({ ...prev, role: data.role }))
    } catch (err) {
      setError(err.message || 'That did not work. Please try again.')
      setSaving(false)
    }
  }

  return (
    <div className="page-body cream-page">
      <SiteNav active="seller" />
      <div style={{ padding: '4rem 5%', maxWidth: '600px', margin: '0 auto' }}>
        <div className="cpc-card" style={{ padding: '2.5rem 2rem' }}>
          <h1 style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.8rem', lineHeight: 1.15, textTransform: 'uppercase', color: 'var(--navy)', marginBottom: '.75rem' }}>Open your store</h1>
          <p className="muted" style={{ lineHeight: 1.7, marginBottom: '1.25rem' }}>
            Sell the practice plans, drills and playbooks you already use. You keep your library and everything you've bought.
          </p>
          <ul style={{ color: 'var(--navy)', lineHeight: 1.7, paddingLeft: '1.2rem', marginBottom: '1.5rem' }}>
            <li>Listing is free, and you set the price.</li>
            <li>We take 12% plus $0.99 when something sells.</li>
            <li>To get paid, you'll connect your bank through Stripe.</li>
          </ul>
          {error && <p role="alert" className="auth-error" style={{ marginBottom: '1rem' }}>{error}</p>}
          <button className="btn btn-green" onClick={handleStart} disabled={saving}>{saving ? 'Opening...' : 'Start Selling'}</button>
        </div>
      </div>
    </div>
  )
}
