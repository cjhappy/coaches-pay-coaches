import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { GROUPS, toCsv } from '../lib/emailList'

export default function AdminEmails() {
  const [people, setPeople] = useState(null)
  const [settings, setSettings] = useState(null)
  const [failed, setFailed] = useState(false)
  const [address, setAddress] = useState('')
  const [saved, setSaved] = useState(null)
  const [gone, setGone] = useState('')
  const [goneNote, setGoneNote] = useState(null)

  async function load() {
    const [list, set] = await Promise.all([supabase.rpc('admin_email_list'), supabase.rpc('admin_email_settings')])
    if (list.error || set.error) { console.error('Could not load emails:', (list.error || set.error).message); setFailed(true); return }
    setFailed(false)
    setPeople(list.data || [])
    setSettings(set.data)
    setAddress(before => before || set.data?.address || '')
  }
  useEffect(() => { load() }, [])

  function download([key, label, test]) {
    const url = URL.createObjectURL(new Blob([toCsv(people.filter(test))], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `CPC email list - ${label.replace(/[^\w ]/g, '')}.csv` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function saveFollowUps(on) {
    if (on && address.trim().length < 10) { setSaved('Add a full mailing address first.'); return }
    setSaved('Saving...')
    const { data, error } = await supabase.rpc('admin_email_settings', { p_address: address.trim(), p_on: on })
    if (error) { setSaved("That didn't save. Please try again."); return }
    setSettings(data)
    setSaved(on ? 'Saved. Follow-up emails are on.' : 'Saved. Follow-up emails are off.')
  }

  async function takeOff(e) {
    e.preventDefault()
    const emails = gone.split(/[\s,;]+/).filter(x => x.includes('@'))
    if (!emails.length) { setGoneNote('Type or paste at least one email.'); return }
    setGoneNote('Working...')
    let removed = 0
    for (const email of emails) {
      const { data, error } = await supabase.rpc('admin_stop_news', { p_email: email })
      if (error) { setGoneNote(`Stopped at ${email}. Please try again.`); load(); return }
      if (data > 0) removed++
    }
    setGone('')
    setGoneNote(`${removed} taken off.${removed < emails.length ? ` ${emails.length - removed} weren't on the list.` : ''}`)
    load()
  }

  if (!people) return <p className="muted">{failed ? "Couldn't load this. Refresh the page to try again." : 'Loading...'}</p>
  return (
    <div className="growth">
      <section className="cpc-card growth-card">
        <h2>{people.length} {people.length === 1 ? 'person wants' : 'people want'} your news</h2>
        <p>Everyone here said yes to emails. Download a group, then send to it with Broadcasts in Resend.</p>
        <ul className="growth-groups">{GROUPS.map(g => {
          const n = people.filter(g[2]).length
          return <li key={g[0]}><span><strong>{g[1]}</strong> {n}</span><button type="button" className="btn btn-ghost-dark" disabled={!n} aria-label={`Download ${g[1]}`} onClick={() => download(g)}>Download</button></li>
        })}</ul>
      </section>

      <section className="cpc-card growth-card">
        <h2>Follow-up emails: {settings?.on ? 'on' : 'off'}</h2>
        <p>These go out by themselves, only to new people who said yes to news.</p>
        <ul className="growth-plain">
          <li><strong>After 1 day,</strong> buyers who haven't bought: how to find a plan.</li>
          <li><strong>After 2 days,</strong> sellers who haven't posted: be an Original Coach.</li>
          <li><strong>After 7 days,</strong> sellers who still haven't: photos of your notes work.</li>
        </ul>
        <label>Mailing address<input className="form-input" maxLength={200} value={address} onChange={e => { setAddress(e.target.value); setSaved(null) }} placeholder="PO Box 123, Sterling, MA 01564" /></label>
        <p className="muted">US law says marketing emails must show one, and everyone who gets an email sees it. A PO box counts, so you don't have to use your home.</p>
        <div className="growth-do">
          <button type="button" className="btn btn-green" onClick={() => saveFollowUps(true)}>{settings?.on ? 'Save Address' : 'Turn On'}</button>
          {settings?.on && <button type="button" className="btn btn-ghost-dark" onClick={() => saveFollowUps(false)}>Turn Off</button>}
          {saved && <span role="status">{saved}</span>}
        </div>
        {settings?.sent > 0 && <p className="muted">{settings.sent} sent so far.</p>}
      </section>

      <form className="cpc-card growth-card" onSubmit={takeOff}>
        <h2>Take someone off the list</h2>
        <p>If someone unsubscribes in Resend or asks you to stop, add their email here too, so the site stops as well.</p>
        <label>Emails<input className="form-input" value={gone} onChange={e => { setGone(e.target.value); setGoneNote(null) }} placeholder="coach@example.com" /></label>
        <div className="growth-do"><button className="btn btn-ghost-dark">Take Off</button>{goneNote && <span role="status">{goneNote}</span>}</div>
      </form>
    </div>
  )
}
