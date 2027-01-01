import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { track } from '../lib/track'
import { money } from '../lib/bundles'
import { authPath } from '../lib/authPath'

const MAX_QUANTITY = 50 // must match create-checkout.js

function buyerMessage(data, status) {
  const text = data?.error || ''
  if (data?.forBuyer) return text
  if (/Stripe/.test(text)) return "This seller hasn't finished setting up payments yet. Please check back later."
  if (/Listing not found/.test(text)) return 'This listing is no longer available.'
  return status ? 'Something went wrong. Please try again or contact support.' : 'Network error. Check your connection and try again.'
}

// Everything between the price and Stripe. Used for a listing or a bundle.
export default function BuyPanel({ listing, bundle, initialError }) {
  const { user } = useAuth()
  const item = bundle || listing
  const teamPrice = listing?.team_price
  const [license, setLicense] = useState('single')
  const [quantity, setQuantity] = useState(1)
  const [consent, setConsent] = useState(false)
  const [buying, setBuying] = useState(false)
  const [error, setError] = useState(initialError || null)
  const [copiesOpen, setCopiesOpen] = useState(false)
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeText, setCodeText] = useState('')
  const [code, setCode] = useState(null) // { code, percentOff }
  const [codeError, setCodeError] = useState(null)
  const [checking, setChecking] = useState(false)

  const isTeam = license === 'team'
  const copies = isTeam ? 1 : quantity
  const fullPrice = Number(isTeam ? teamPrice : item.price)
  // Same rounding as applyCode in netlify/lib/pricing.js
  const each = code ? Math.round(Math.round(fullPrice * 100) * (100 - code.percentOff) / 100) / 100 : fullPrice

  async function applyCode(e) {
    e.preventDefault()
    setChecking(true)
    setCodeError(null)
    try {
      const res = await fetch('/.netlify/functions/check-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: listing.id, code: codeText }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setCode(data)
    } catch (err) {
      setCodeError(err.message || 'Could not check that code. Please try again.')
    }
    setChecking(false)
  }

  async function buy() {
    if (!consent) { setError('Please confirm you agree to the no-refund policy.'); return }
    setBuying(true)
    setError(null)
    let res, data
    try {
      const { data: { session } } = await supabase.auth.getSession()
      res = await fetch('/.netlify/functions/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Guests can buy too, so no session is not an error
          ...(session?.access_token ? { 'Authorization': `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ listingId: listing?.id, bundleId: bundle?.id, buyerId: user?.id, quantity: copies, license, code: code?.code }),
      })
      data = await res.json()
    } catch { /* handled below */ }
    if (!data?.url) {
      setError(buyerMessage(data, res?.status))
      setBuying(false)
      return
    }
    // Give tracking a moment, but never hold up checkout for it
    await Promise.race([track('checkout_start', listing?.id || bundle.items[0].id), new Promise(r => setTimeout(r, 600))])
    window.location.href = data.url
  }

  return (
    <div className="buy-panel">
      {teamPrice > 0 && (
        <fieldset className="license-options">
          <legend>Who is it for?</legend>
          {[['single', 'Just me', 'One coach', listing.price], ['team', 'My whole staff', 'Share it with every coach on your team', teamPrice]].map(([key, label, detail, price]) => (
            <label key={key} className={license === key ? 'picked' : ''}>
              <input type="radio" name="license" checked={license === key} onChange={() => setLicense(key)} />
              <span><strong>{label}</strong><small>{detail}</small></span>
              <strong>{money(price)}</strong>
            </label>
          ))}
        </fieldset>
      )}

      <label className="consent">
        <input type="checkbox" checked={consent} onChange={e => { setConsent(e.target.checked); setError(null) }} />
        <span className="muted">I understand that all sales are final and agree to the <a className="text-link" href="/refunds" target="_blank" rel="noopener noreferrer">no-refund policy</a>.</span>
      </label>

      <button type="button" className="btn btn-green" style={{ justifyContent: 'center' }} onClick={buy} disabled={buying}>
        {buying ? 'Opening checkout...' : `${copies > 1 ? `Buy ${copies} copies` : 'Buy Now'} · ${money(each * copies)}`}
      </button>
      {code && <p className="muted" style={{ textAlign: 'center', fontSize: '.875rem' }}>You save {money((fullPrice - each) * copies)}</p>}
      {error && <p role="alert" className="auth-error">{error}</p>}

      {((listing && !code && !codeOpen) || (!isTeam && !copiesOpen)) && (
        <div className="buy-extras">
          {!isTeam && !copiesOpen && <button type="button" className="link-button" onClick={() => setCopiesOpen(true)}>Buy more copies</button>}
          {listing && !code && !codeOpen && <button type="button" className="link-button" onClick={() => setCodeOpen(true)}>Have a discount code?</button>}
        </div>
      )}

      {!isTeam && copiesOpen && (
        <div className="copies-row">
          <span>Copies</span>
          <div className="stepper">
            <button type="button" aria-label="Fewer copies" disabled={quantity <= 1} onClick={() => setQuantity(q => q - 1)}>−</button>
            <span aria-live="polite">{quantity}</span>
            <button type="button" aria-label="More copies" disabled={quantity >= MAX_QUANTITY} onClick={() => setQuantity(q => q + 1)}>+</button>
          </div>
        </div>
      )}

      {listing && (code ? (
        <p className="code-applied" role="status"><span><strong>{code.code}</strong>: {code.percentOff}% off</span><button type="button" className="link-button" onClick={() => { setCode(null); setCodeText('') }}>Remove</button></p>
      ) : codeOpen ? (
        <form className="code-form" onSubmit={applyCode}>
          <label className="form-label" htmlFor="discount-code">Discount code</label>
          <div>
            <input id="discount-code" className="form-input" autoFocus autoCapitalize="characters" autoComplete="off" maxLength={20} value={codeText} onChange={e => { setCodeText(e.target.value.toUpperCase()); setCodeError(null) }} />
            <button className="btn btn-ghost-dark" disabled={checking || !codeText.trim()}>{checking ? 'Checking...' : 'Apply'}</button>
          </div>
          {codeError && <p role="alert" className="auth-error">{codeError}</p>}
        </form>
      ) : null)}

      {!user && (
        <p className="muted" style={{ fontSize: '.875rem', textAlign: 'center', lineHeight: 1.5 }}>
          Buying as a guest. We'll email your download. <Link className="text-link" to={authPath()}>Log in</Link> to keep it in your library.
        </p>
      )}
    </div>
  )
}
