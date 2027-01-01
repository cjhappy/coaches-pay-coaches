import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const check = { display: 'flex', alignItems: 'flex-start', gap: '10px', color: 'var(--navy)', fontSize: '.92rem', cursor: 'pointer', lineHeight: 1.5 }

export default function AdminSite() {
  const [form, setForm] = useState(null)
  const [status, setStatus] = useState(null)
  const set = (key, value) => { setForm(f => ({ ...f, [key]: value })); setStatus(null) }

  useEffect(() => {
    supabase.from('site_settings').select('*').eq('id', 1).single().then(({ data, error }) => {
      if (error) setStatus("Couldn't load these settings. Refresh the page to try again.")
      else setForm(data)
    })
  }, [])

  async function save(e) {
    e.preventDefault()
    const link = (form.banner_link || '').trim()
    if (link && !/^(\/(?!\/)|https:\/\/)/.test(link)) { setStatus('The link must start with / or https://'); return }
    setStatus('Saving...')
    const { data, error } = await supabase.from('site_settings').update({
      banner_on: form.banner_on, banner_text: (form.banner_text || '').trim() || null, banner_link: link || null,
      show_buyer_counts: form.show_buyer_counts, updated_at: new Date().toISOString(),
    }).eq('id', 1).select()
    setStatus(error || !data?.length ? "Couldn't save. Please try again." : 'Saved. Visitors see it the next time they load a page.')
  }

  const [recapStatus, setRecapStatus] = useState(null)
  async function sendRecap() {
    setRecapStatus('Sending...')
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/.netlify/functions/test-recap', { method: 'POST', headers: { 'Authorization': `Bearer ${session?.access_token}` } }).catch(() => null)
    setRecapStatus(res?.ok ? 'Sent. Check your inbox.' : "Couldn't send it. Please try again.")
  }

  if (!form) return <p className="muted">{status || 'Loading...'}</p>
  return (
    <form onSubmit={save} className="cpc-card" style={{ padding: '1.5rem', maxWidth: '640px' }}>
      <h2 className="shelf-title" style={{ marginBottom: '1rem' }}>Announcement bar</h2>
      <label style={{ ...check, marginBottom: '1rem' }}><input type="checkbox" checked={form.banner_on} onChange={e => set('banner_on', e.target.checked)} style={{ marginTop: '4px' }} />Show it at the top of every page</label>
      <label className="form-label" htmlFor="bar-text">Message</label>
      <input id="bar-text" className="form-input" maxLength={90} value={form.banner_text || ''} onChange={e => set('banner_text', e.target.value)} placeholder="New this week: mid-season basketball drills" />
      <p className="muted" style={{ fontSize: '.875rem', margin: '4px 0 1rem' }}>{(form.banner_text || '').length}/90. Keep it short so it fits on phones.</p>
      <label className="form-label" htmlFor="bar-link">Link (optional)</label>
      <input id="bar-link" className="form-input" value={form.banner_link || ''} onChange={e => set('banner_link', e.target.value)} placeholder="/marketplace?sport=Basketball" />
      <h2 className="shelf-title" style={{ margin: '2rem 0 1rem' }}>Buyer counts</h2>
      <label style={check}><input type="checkbox" checked={form.show_buyer_counts} onChange={e => set('show_buyer_counts', e.target.checked)} style={{ marginTop: '4px' }} /><span>Show "Bought by 10+ coaches" on listings with at least 5 buyers. This makes sellers' sales partly public, so check with them first.</span></label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
        <button className="btn btn-green">Save</button>
        {status && <span role="status" style={{ color: 'var(--navy)', fontSize: '.88rem' }}>{status}</span>}
      </div>
      <h2 className="shelf-title" style={{ margin: '2rem 0 .5rem' }}>Weekly recap</h2>
      <p className="muted" style={{ fontSize: '.9rem', marginBottom: '1rem' }}>Goes out Monday mornings to people who turned it on. Send yourself yours to see how it looks.</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ghost-dark" onClick={sendRecap}>Send Me My Recap</button>
        {recapStatus && <span role="status" style={{ color: 'var(--navy)', fontSize: '.88rem' }}>{recapStatus}</span>}
      </div>
    </form>
  )
}
