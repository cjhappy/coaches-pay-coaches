import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { agesPhrase } from '../lib/aboutCoach'
import SiteNav from '../components/SiteNav'
import EmailPreferences from '../components/EmailPreferences'
import AvatarUploader from '../components/AvatarUploader'
import HandleEditor from '../components/HandleEditor'

const ROLES = { buyer: 'Buyer account', seller: 'Seller account', both: 'Buyer and seller account' }

function EmailForm({ currentEmail, onDone, onCancel }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (!email || email === currentEmail) { setError('Enter a new email address.'); return }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ email })
    setLoading(false)
    if (error) setError(error.message)
    else onDone('Check your new email address to confirm the change.')
  }

  return (
    <form className="settings-form" onSubmit={handleSubmit}>
      <div>
        <label className="form-label" htmlFor="new-email">New Email</label>
        <input id="new-email" className="form-input" type="email" autoComplete="email" autoFocus value={email} onChange={e => setEmail(e.target.value)} placeholder="new@email.com" />
      </div>
      {error && <p role="alert" className="auth-error">{error}</p>}
      <div className="settings-actions">
        <button className="btn btn-green" type="submit" disabled={loading}>{loading ? 'Updating...' : 'Update Email'}</button>
        <button className="btn btn-ghost-dark" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function PasswordForm({ onDone, onCancel }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) setError(error.message)
    else onDone('Password updated.')
  }

  return (
    <form className="settings-form" onSubmit={handleSubmit}>
      <div className="settings-pair">
        <div>
          <label className="form-label" htmlFor="new-password">New Password</label>
          <input id="new-password" className="form-input" type="password" autoComplete="new-password" autoFocus value={password} onChange={e => setPassword(e.target.value)} minLength={6} />
        </div>
        <div>
          <label className="form-label" htmlFor="confirm-password">Confirm Password</label>
          <input id="confirm-password" className="form-input" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} minLength={6} />
        </div>
      </div>
      {error && <p role="alert" className="auth-error">{error}</p>}
      <div className="settings-actions">
        <button className="btn btn-green" type="submit" disabled={loading}>{loading ? 'Updating...' : 'Update Password'}</button>
        <button className="btn btn-ghost-dark" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

// One line that opens into its form when they want to change it
function LoginRow({ label, value, children }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState(null)
  return (
    <div className="settings-row">
      <div className="settings-line">
        <div>
          <strong>{label}</strong>
          <span className="muted">{value}</span>
        </div>
        {!open && <button type="button" className="btn btn-ghost-dark" aria-label={'Change ' + label.toLowerCase()} onClick={() => { setMessage(null); setOpen(true) }}>Change</button>}
      </div>
      {message && <p role="status" className="settings-done">{message}</p>}
      {open && children({ onDone: text => { setMessage(text); setOpen(false) }, onCancel: () => setOpen(false) })}
    </div>
  )
}

export default function AccountSettings() {
  const { user, profile } = useAuth()

  return (
    <div className="page-body cream-page">
      <Helmet>
        <title>Account Settings | Coaches Pay Coaches</title>
      </Helmet>
      <SiteNav active="settings" />

      <div className="dash-header settings-header">
        <h1>Account <em>Settings</em></h1>
        <p>{profile?.full_name}{ROLES[profile?.role] && `, ${ROLES[profile.role].toLowerCase()}`}</p>
      </div>

      <div className="dash-body settings-grid">
        <div>
          <section className="cpc-card" style={{ marginBottom: '1.5rem' }}><AvatarUploader /></section>
          <section className="cpc-card" style={{ marginBottom: '1.5rem' }}>
            <h2>Your Team</h2>
            <p style={{ margin: '0 0 1rem', lineHeight: 1.5 }}>{profile?.main_sport ? [profile.main_sport, agesPhrase(profile.team_ages || [])].filter(Boolean).join(', ') : 'Tell us what you coach, and we can show you plans that fit.'}</p>
            <Link className="btn btn-ghost-dark" to="/welcome">{profile?.main_sport ? 'Change' : 'Set Up'}</Link>
          </section>
          <HandleEditor />
          <section className="cpc-card">
            <h2>Login</h2>
            <LoginRow label="Email" value={user?.email}>
              {actions => <EmailForm currentEmail={user?.email} {...actions} />}
            </LoginRow>
            <LoginRow label="Password" value="Hidden for your security">
              {actions => <PasswordForm {...actions} />}
            </LoginRow>
          </section>
        </div>
        <section className="cpc-card">
          <h2>Emails You Get</h2>
          <EmailPreferences />
        </section>
      </div>
    </div>
  )
}
