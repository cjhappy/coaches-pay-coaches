import { Helmet } from 'react-helmet-async'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { rememberPlace } from '../lib/arrival'

// A new key when the address changes, so "Log In" and "Sign Up" links also
// work for someone who is already on this page
export default function AuthForm() {
  const { search } = useLocation()
  return <Form key={search} />
}

function Form() {
  const { signIn, signUp, accountGone } = useAuth()
  const [mode, setMode] = useState(new URLSearchParams(window.location.search).get('mode') === 'signup' ? 'signup' : 'login')
  const [roles, setRoles] = useState({ buyer: true, seller: new URLSearchParams(window.location.search).get('sell') === '1' })
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [news, setNews] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(new URLSearchParams(window.location.search).get('link') === 'old' ? 'That link was already used or is too old. Your account may already be on, so try logging in. If it isn\'t, we\'ll send you a new link.' : null)
  const [unconfirmed, setUnconfirmed] = useState(null) // an address still waiting to be confirmed
  const [resending, setResending] = useState(false)
  const [forgotPassword, setForgotPassword] = useState(false)

  function toggleRole(r) {
    setRoles(prev => {
      const next = { ...prev, [r]: !prev[r] }
      if (!next.buyer && !next.seller) return prev
      return next
    })
  }

  function getRole() {
    if (roles.buyer && roles.seller) return 'both'
    if (roles.seller) return 'seller'
    return 'buyer'
  }

  // If they arrived via a referral link (?ref=CODE), link the new account
  // to whoever referred them. This runs after signup, fire-and-forget —
  // referral tracking is a nice-to-have and should never block or fail the
  // actual signup if something goes wrong here. Goes through our own
  // server function rather than updating Supabase directly, since the new
  // account has no real login session yet at this point (email isn't
  // confirmed) and can't pass our normal row-level security checks.
  async function attributeReferral(newUserId) {
    if (!newUserId) return
    const refCode = new URLSearchParams(window.location.search).get('ref')
    if (!refCode) return

    try {
      await fetch('/.netlify/functions/attribute-referral', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newUserId, refCode })
      })
    } catch (err) {
      console.error('Referral attribution failed:', err.message)
    }
  }

  // Fire-and-forget, same pattern as attributeReferral above — never blocks
  // or fails the signup itself. The function decides server-side whether
  // this account is a seller and whether it's already been sent.
  async function sendWelcomeEmail(newUserId) {
    if (!newUserId) return
    try {
      await fetch('/.netlify/functions/send-welcome-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newUserId })
      })
    } catch (err) {
      console.error('Welcome email trigger failed:', err.message)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setUnconfirmed(null)
    setLoading(true)

    if (forgotPassword) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'https://coachespaycoaches.org/reset-password'
      })
      if (error) setError(error.message)
      else setMessage('Check your email for a password reset link!')
      setLoading(false)
      return
    }

    if (mode === 'signup') {
      const { data, error } = await signUp({ email, password, fullName, role: getRole(), news })
      if (error) setError(error.message)
      else {
        setMessage(`Almost done. We sent an email to ${email}. Open it and tap the button to turn on your account. Then we'll help you set up.`)
        rememberPlace(new URLSearchParams(window.location.search).get('next'))
        setUnconfirmed(email)
        attributeReferral(data?.user?.id)
        sendWelcomeEmail(data?.user?.id)
      }
    } else {
      const { error } = await signIn({ email, password, rememberMe })
      // On success the app moves on to the page they came for
      if (/not confirmed/i.test(error?.message)) {
        setError("Your account isn't turned on yet. Open the email we sent you and tap the button.")
        setUnconfirmed(email)
      } else if (/invalid login/i.test(error?.message)) setError("That email and password don't match. Check both, or tap Forgot password.")
      else if (error) setError(error.message)
    }
    setLoading(false)
  }

  async function sendAgain() {
    setResending(true)
    const { error } = await supabase.auth.resend({ type: 'signup', email: unconfirmed })
    setResending(false)
    if (error) { setMessage(null); setError(/second|rate|limit/i.test(error.message) ? 'We just sent one. Wait a minute, then try again.' : "That didn't send. Please try again."); return }
    setError(null)
    setMessage(`Sent again to ${unconfirmed}. It can take a few minutes. Look in your spam folder too.`)
  }

  return (
    <div className="auth-wrapper">
      <Helmet><title>Log In or Sign Up | Coaches Pay Coaches</title><meta name="robots" content="noindex" /></Helmet>
      <div className="auth-card">
        <img src="/cpc-logo-tagline.svg" alt="Coaches Pay Coaches — Learn. Share. Earn." className="auth-logo-img" />
        <h1 className="auth-sub">
          {forgotPassword ? 'Reset your password.' : mode === 'login' ? 'Welcome back, Coach.' : 'Create your free account.'}
        </h1>

        {!forgotPassword && (
          <div className="auth-toggle">
            <button aria-pressed={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')} type="button">Log In</button>
            <button aria-pressed={mode === 'signup'} className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')} type="button">Sign Up</button>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {mode === 'signup' && !forgotPassword && (
            <>
              <label>Full Name
                <input type="text" autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" maxLength={80} required />
              </label>

              <p className="auth-label" id="role-question">I want to (pick one or both)</p>
              <div className="role-picker" role="group" aria-labelledby="role-question">
                <button
                  type="button"
                  className={"role-btn " + (roles.buyer ? 'selected' : '')}
                  aria-pressed={roles.buyer}
                  onClick={() => toggleRole('buyer')}
                >
                  Buy
                  <span>Get plans from other coaches</span>
                </button>
                <button
                  type="button"
                  className={"role-btn " + (roles.seller ? 'selected' : '')}
                  aria-pressed={roles.seller}
                  onClick={() => toggleRole('seller')}
                >
                  Sell
                  <span>Get paid for mine</span>
                </button>
              </div>
              {roles.seller && (
                <p style={{ color: 'var(--muted)', fontSize: '.875rem', marginTop: '.5rem' }}>To get paid, you'll connect your bank through Stripe after you sign up.</p>
              )}
              {roles.buyer && roles.seller && (
                <p style={{ color: 'var(--green)', fontSize: '.875rem', marginTop: '.5rem' }}>✓ You'll be able to both buy and sell</p>
              )}
            </>
          )}

          <label>Email
            <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="coach@example.com" required />
          </label>

          {!forgotPassword && (
            <label>Password
              <input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'signup' ? 'At least 6 characters' : ''} required minLength={6} />
            </label>
          )}

          {mode === 'login' && !forgotPassword && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', margin: 0, cursor: 'pointer', color: 'var(--muted)', fontSize: '.875rem', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>
                <input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)} style={{ width: '18px', height: '18px', margin: 0, padding: 0, accentColor: '#FDFB54' }} />
                Remember me
              </label>
              <button type="button" onClick={() => { setForgotPassword(true); setError(null); setMessage(null) }} style={{ background: 'none', border: 'none', color: 'var(--green)', fontSize: '.95rem', cursor: 'pointer', minHeight: '44px', padding: 0 }}>
                Forgot password?
              </button>
            </div>
          )}

          {mode === 'signup' && !forgotPassword && (
            <label className="auth-news">
              <input type="checkbox" checked={news} onChange={e => setNews(e.target.checked)} />
              <span>Email me new plans and CPC news. You can stop any time.</span>
            </label>
          )}

          {accountGone && !error && !message && <p role="status" className="auth-message">That account was deleted, so we logged you out. You can make a new one any time.</p>}
          {error && <p role="alert" className="auth-error">{error}</p>}
          {message && <p role="status" className="auth-message">{message}</p>}
          {unconfirmed && !forgotPassword && (
            <button type="button" className="auth-again" onClick={sendAgain} disabled={resending}>{resending ? 'Sending...' : "Didn't get it? Send it again"}</button>
          )}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? 'Loading...' : forgotPassword ? 'Send Reset Link' : mode === 'login' ? 'Log In' : 'Create Account'}
          </button>

          {forgotPassword && (
            <button type="button" onClick={() => { setForgotPassword(false); setError(null); setMessage(null) }} style={{ width: '100%', marginTop: '.75rem', padding: '.75rem', background: 'transparent', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--muted)', cursor: 'pointer', fontSize: '.9rem' }}>
              Back to Login
            </button>
          )}
        </form>
      </div>
    </div>
  )
}