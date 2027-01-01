import { Helmet } from 'react-helmet-async'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import SiteNav from '../components/SiteNav'

export default function FindOrder() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setStatus('sending')
    setError(null)
    try {
      const res = await fetch('/.netlify/functions/resend-downloads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Something went wrong. Please try again.')
      setStatus('sent')
    } catch (err) {
      setError(err.message)
      setStatus('idle')
    }
  }

  return (
    <div className="page-body cream-page">
      <Helmet><title>Find Your Download | Coaches Pay Coaches</title><meta name="robots" content="noindex" /></Helmet>
      <SiteNav />
      <div style={{ padding: '4rem 5%', maxWidth: '560px', margin: '0 auto' }}>
        <div className="cpc-card" style={{ padding: '2.5rem 2rem' }}>
          <h1 style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.6rem', textTransform: 'uppercase', color: 'var(--navy)', marginBottom: '.75rem' }}>Get your download link</h1>
          {status === 'sent' ? (
            <p role="status" className="muted" style={{ lineHeight: 1.7 }}>
              If we have orders for <strong>{email}</strong>, new links are on the way. Check your spam folder too. You can ask again in 15 minutes.
            </p>
          ) : (
            <form onSubmit={handleSubmit}>
              <p className="muted" style={{ lineHeight: 1.7, marginBottom: '1.25rem' }}>
                Bought without an account? Enter the email you used at checkout and we'll send new links for everything you bought.
              </p>
              <label className="form-label" htmlFor="order-email">Email</label>
              <input id="order-email" className="form-input" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
              {error && <p role="alert" className="auth-error" style={{ marginTop: '.75rem' }}>{error}</p>}
              <button className="btn btn-green" style={{ width: '100%', justifyContent: 'center', marginTop: '1.25rem' }} disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending...' : 'Email My Links'}
              </button>
            </form>
          )}
          <p className="muted" style={{ fontSize: '.875rem', marginTop: '1.5rem' }}>
            Have an account? Your files are in <Link to="/purchases" style={{ color: 'var(--navy)', fontWeight: 700 }}>My Purchases</Link>.
          </p>
        </div>
      </div>
    </div>
  )
}
