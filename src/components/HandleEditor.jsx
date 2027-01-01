import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { cleanHandle, handleLabel, HANDLE_MAX } from '../lib/handle'

const readable = error => error?.code === 'P0001' ? error.message : 'That did not save. Please try again.'

// Lets a coach pick the short address of their page. The database has the
// final say on which ones are allowed.
export default function HandleEditor() {
  const { profile, setProfile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [check, setCheck] = useState(null) // { handle, problem }
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  const handle = profile?.handle
  const wanted = text.replace(/-$/, '')
  const open = editing || !handle
  const checked = check?.handle === wanted ? check : null

  useEffect(() => {
    if (!open || wanted.length < 3 || wanted === handle) return
    let current = true
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc('check_handle', { p_handle: wanted })
      if (current && !error) setCheck({ handle: wanted, problem: data })
    }, 400)
    return () => { current = false; clearTimeout(timer) }
  }, [wanted, open, handle])

  function startEditing() {
    setText(handle || '')
    setError(null)
    setEditing(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const { data, error } = await supabase.rpc('set_handle', { p_handle: wanted })
    setSaving(false)
    if (error) { setError(readable(error)); return }
    setProfile(prev => ({ ...prev, handle: data }))
    setEditing(false)
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText('https://' + handleLabel(handle))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* the address is on screen to select by hand */ }
  }

  return (
    <div className="cpc-card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
      <h2 style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase', color: 'var(--navy)', marginBottom: '.5rem' }}>Your Page Address</h2>
      {!open ? (
        <>
          <p style={{ color: 'var(--navy)', fontWeight: 700, overflowWrap: 'anywhere', marginBottom: '.9rem' }}>{handleLabel(handle)}</p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-green" style={{ padding: '8px 18px', fontSize: '.875rem' }} onClick={handleCopy}>{copied ? 'Copied!' : 'Copy Link'}</button>
            <button type="button" className="btn btn-ghost-dark" style={{ padding: '8px 18px', fontSize: '.875rem' }} onClick={startEditing}>Change</button>
          </div>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <p className="muted" style={{ fontSize: '.88rem', lineHeight: 1.6, marginBottom: '.9rem' }}>
            {handle ? 'Links with your old address will keep working. You can have up to 3 addresses in total.' : 'Pick a short link for your Instagram bio, emails and business cards.'}
          </p>
          <label className="form-label" htmlFor="page-address">Address</label>
          <div className="handle-field">
            <span aria-hidden="true">coachespaycoaches.org/</span>
            <input id="page-address" value={text} onChange={e => { setText(cleanHandle(e.target.value)); setError(null) }}
              maxLength={HANDLE_MAX} placeholder={cleanHandle(profile?.full_name || '') || 'your-name'} required minLength={3}
              autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} aria-describedby="page-address-note" />
          </div>
          <p id="page-address-note" role="status" style={{ fontSize: '.875rem', margin: '6px 0 .9rem', minHeight: '1.3em', fontWeight: checked ? 700 : 400, color: error || checked?.problem ? '#b91c1c' : 'var(--navy)' }}>
            {error || (checked ? checked.problem || `${wanted} is available.` : wanted.length < 3 ? 'At least 3 characters: letters, numbers and dashes.' : wanted === handle ? 'This is your address now.' : 'Checking...')}
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button className="btn btn-green" style={{ padding: '8px 18px', fontSize: '.875rem' }} disabled={saving || wanted.length < 3 || wanted === handle || !!checked?.problem}>{saving ? 'Saving...' : 'Save Address'}</button>
            {handle && <button type="button" className="btn btn-ghost-dark" style={{ padding: '8px 18px', fontSize: '.875rem' }} onClick={() => setEditing(false)}>Cancel</button>}
          </div>
        </form>
      )}
    </div>
  )
}
