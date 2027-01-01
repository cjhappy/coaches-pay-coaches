import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { savedSource } from '../lib/source'

// For visitors who aren't ready to make an account. People with one turn
// news on in Account Settings instead.
export default function JoinList() {
  const { user } = useAuth()
  const [email, setEmail] = useState('')
  const [isGroup, setIsGroup] = useState(false)
  const [website, setWebsite] = useState('')
  const [state, setState] = useState(null) // 'sending', 'sent', or what went wrong
  if (user) return null

  async function join(e) {
    e.preventDefault()
    if (!/^\S+@\S+\.[a-z]{2,}$/i.test(email.trim())) { setState('Type your email, like coach@example.com.'); return }
    setState('sending')
    try {
      const res = await fetch('/.netlify/functions/join-list', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), isGroup, website, source: savedSource() }),
      })
      const data = await res.json().catch(() => ({}))
      setState(res.ok ? 'sent' : data.error || 'That did not work. Please try again.')
    } catch { setState('That did not work. Check your connection and try again.') }
  }

  if (state === 'sent') return (
    <div className="join-list" role="status"><h2>Check your email</h2><p>We sent a link to <strong>{email.trim()}</strong>. Tap it and you're on the list. Look in your spam folder too.</p></div>
  )
  const problem = state && state !== 'sending' ? state : null
  return (
    <form className="join-list" onSubmit={join} noValidate>
      <h2>Not ready to sign up?</h2>
      <p>Get new plans and CPC news by email. No account needed.</p>
      <div className="join-row">
        <input className="form-input" type="email" autoComplete="email" aria-label="Your email" placeholder="coach@example.com" value={email} onChange={e => { setEmail(e.target.value); if (problem) setState(null) }} aria-invalid={!!problem} aria-describedby={problem ? 'join-problem' : undefined} />
        <button className="btn btn-green" disabled={state === 'sending'}>{state === 'sending' ? 'Sending...' : 'Email Me'}</button>
      </div>
      <label className="join-group"><input type="checkbox" checked={isGroup} onChange={e => setIsGroup(e.target.checked)} /> I run a league, club or school program</label>
      <div className="join-hide" aria-hidden="true"><label>Leave this empty <input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label></div>
      {problem && <p role="alert" id="join-problem" className="form-problem">{problem}</p>}
      <small>You can stop any time.</small>
    </form>
  )
}
