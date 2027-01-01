import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { cleanTag } from '../lib/source'

const RANGES = [7, 30, 90]
const PAGES = [['/', 'Home page'], ['/original', 'Original Coaches'], ['/marketplace', 'Browse plans'], ['/auth?mode=signup&sell=1', 'Sign up to sell'], ['/auth?mode=signup', 'Sign up'], ['other', 'A different page']]
const PLACES = ['Instagram bio', 'Instagram story', 'Instagram reel', 'Instagram post', 'Text message', 'Email', 'Facebook', 'League or club', 'Flyer', 'Something else']
const NAMES = { direct: 'Typed it in, or not known', unknown: 'Before tracking started', 'coach-referral': "Another coach's invite link" }

const nameOf = tag => NAMES[tag] || tag[0].toUpperCase() + tag.slice(1).replace(/-/g, ' ')

// Makes a link that says where it was shared
function LinkMaker() {
  const [page, setPage] = useState('/')
  const [other, setOther] = useState('')
  const [place, setPlace] = useState(PLACES[0])
  const [custom, setCustom] = useState('')
  const [copied, setCopied] = useState(false)
  const tag = cleanTag(place === 'Something else' ? custom : place)
  let link = null, problem = null
  try {
    const url = new URL(page === 'other' ? other.trim().replace(/^(www\.)?coachespaycoaches\.org/i, 'https://coachespaycoaches.org') : page, 'https://coachespaycoaches.org')
    if (page === 'other' && !other.trim()) problem = 'Paste the page you want to share.'
    else if (url.hostname.replace(/^www\./, '') !== 'coachespaycoaches.org') problem = 'That needs to be a page on coachespaycoaches.org.'
    else if (!tag) problem = 'Say where you are sharing it, like "chris instagram".'
    else { url.searchParams.set('utm_source', tag); link = url.toString() }
  } catch { problem = "That doesn't look like a link." }

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { window.prompt('Copy this link:', link) }
  }
  return (
    <section className="cpc-card growth-card">
      <h2>Make a link to share</h2>
      <p>Use a different link in each place, and you'll see which ones bring coaches in.</p>
      <div className="growth-pick">
        <label>Page<select className="form-input" value={page} onChange={e => setPage(e.target.value)}>{PAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label>Where you'll share it<select className="form-input" value={place} onChange={e => setPlace(e.target.value)}>{PLACES.map(p => <option key={p}>{p}</option>)}</select></label>
        {page === 'other' && <label>Page address<input className="form-input" value={other} onChange={e => setOther(e.target.value)} placeholder="Paste a CPC listing or coach page" /></label>}
        {place === 'Something else' && <label>Name it<input className="form-input" value={custom} onChange={e => setCustom(e.target.value)} placeholder="chris instagram" /></label>}
      </div>
      {problem ? <p className="muted">{problem}</p> : <div className="growth-link"><input className="form-input" readOnly aria-label="Your link" value={link} onClick={e => e.target.select()} /><button type="button" className="btn btn-green" onClick={copy}><span aria-live="polite">{copied ? 'Copied' : 'Copy Link'}</span></button></div>}
    </section>
  )
}

export default function AdminGrowth() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let current = true
    supabase.rpc('admin_growth', { p_days: days, p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }).then(({ data, error }) => {
      if (!current) return
      if (error) console.error('Could not load growth:', error.message)
      else setData(data)
      setFailed(!!error)
    })
    return () => { current = false }
  }, [days])

  const steps = data && [['Visits', data.visits], ['Signed up', data.joined], ['Turned on their account', data.turned_on], ['Said what they coach', data.set_up], ['Posted something', data.posted], ['Bought something', data.bought]]
  return (
    <div className="growth">
      <LinkMaker />
      <div role="group" aria-label="Date range" className="growth-range">
        {RANGES.map(r => <button key={r} type="button" aria-pressed={days === r} onClick={() => setDays(r)}>{r} days</button>)}
      </div>
      {!data ? <p className="muted">{failed ? "Couldn't load this. Refresh the page to try again." : 'Loading...'}</p> : (
        <>
          <section className="cpc-card growth-card">
            <h2>From visit to coach</h2>
            <dl className="growth-steps">{steps.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{Number(n).toLocaleString()}</dd></div>)}</dl>
            <p className="muted">People who signed up in the last {days} days. Admins aren't counted. Also in that time: {data.conversations} {data.conversations === 1 ? 'conversation' : 'conversations'} and {data.requests} {data.requests === 1 ? 'request' : 'requests'}.</p>
          </section>
          <section className="cpc-card growth-card">
            <h2>Where they came from</h2>
            {data.sources.length === 0 ? <p className="muted">Nothing yet.</p> : (
              <div className="growth-scroll" tabIndex={0} role="region" aria-label="Where they came from"><table>
                <thead><tr><th scope="col">Place</th><th scope="col">Visits</th><th scope="col">Signed up</th><th scope="col">Posted</th><th scope="col">Bought</th></tr></thead>
                <tbody>{data.sources.map(s => <tr key={s.source}><th scope="row">{nameOf(s.source)}</th><td>{s.visits}</td><td>{s.joined}</td><td>{s.posted}</td><td>{s.bought}</td></tr>)}</tbody>
              </table></div>
            )}
            {data.referrers.length > 0 && <><h3>Coaches who invited others</h3><ul className="growth-plain">{data.referrers.map(r => <li key={r.name}>{r.name}: {r.joined}</li>)}</ul></>}
          </section>
        </>
      )}
    </div>
  )
}
