import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const RANGES = [7, 30, 90]
const cell = { padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }
const head = { ...cell, fontSize: '.875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }
const left = { textAlign: 'left', whiteSpace: 'normal' }
const dayLabel = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

function Tile({ label, value, note }) {
  return (
    <div className="cpc-card" style={{ padding: '1.25rem' }}>
      <div className="muted" style={{ fontSize: '.875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '8px' }}>{label}</div>
      <div style={{ color: 'var(--navy)', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '2rem' }}>{value.toLocaleString()}</div>
      <div className="muted" style={{ fontSize: '.875rem', marginTop: '4px' }}>{note}</div>
    </div>
  )
}

function DailyVisits({ daily }) {
  const [active, setActive] = useState(null)
  const max = Math.max(1, ...daily.map(d => d.visits))
  const shown = active === null ? null : daily[active]
  return (
    <div className="cpc-card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', color: 'var(--navy)', fontSize: '.875rem', marginBottom: '1rem' }}>
        <strong>Visits per day</strong>
        <span aria-live="polite">{shown ? `${dayLabel(shown.day)}: ${shown.visits} visit${shown.visits === 1 ? '' : 's'}` : `Busiest day: ${max === 1 && !daily.some(d => d.visits) ? 0 : max}`}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '120px', borderBottom: '1px solid var(--border-on-cream)' }} onMouseLeave={() => setActive(null)}>
        {daily.map((d, i) => (
          <div key={d.day} tabIndex={0} role="img" aria-label={`${dayLabel(d.day)}: ${d.visits} visits`}
            onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
            style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <div style={{ width: '100%', maxWidth: '24px', height: `${(d.visits / max) * 100}%`, minHeight: d.visits ? '3px' : 0, borderRadius: '4px 4px 0 0', background: active === i ? 'var(--teal)' : 'var(--navy)' }} />
          </div>
        ))}
      </div>
      <div className="muted" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.875rem', marginTop: '6px' }}>
        <span>{dayLabel(daily[0].day)}</span><span>Today</span>
      </div>
    </div>
  )
}

export default function AdminTraffic() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    async function load() {
      const { data, error } = await supabase.rpc('admin_traffic', {
        p_days: days, p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      if (!current) return
      if (error) console.error('Could not load traffic:', error.message)
      else setData(data)
      setFailed(!!error)
    }
    load()
    const timer = setInterval(() => { if (!document.hidden) load() }, 30000)
    return () => { current = false; clearInterval(timer) }
  }, [days])

  if (!data) return <p className="muted">{failed ? "Couldn't load traffic. Refresh the page to try again." : 'Loading traffic...'}</p>

  const share = n => data.visits ? `${Math.round((n / data.visits) * 100)}% of visits` : 'no visits yet'
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div role="group" aria-label="Date range" style={{ display: 'flex', gap: '6px' }}>
          {RANGES.map(r => (
            <button key={r} aria-pressed={days === r} onClick={() => setDays(r)} style={{ padding: '6px 14px', borderRadius: '100px', border: '1.5px solid var(--navy)', background: days === r ? 'var(--yellow)' : 'transparent', color: 'var(--navy)', fontSize: '.8rem', fontWeight: 600, cursor: 'pointer' }}>{r} days</button>
          ))}
        </div>
        <span className="muted" style={{ fontSize: '.875rem' }}>
          {failed ? '⚠️ Couldn\'t refresh. These may be out of date.' : data.tracking_since ? `Tracking since ${new Date(data.tracking_since).toLocaleDateString()}` : 'Waiting for the first visit'}
        </span>
      </div>

      <div className="admin-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
        <Tile label="Visits" value={data.visits} note={`${data.visits_today} today`} />
        <Tile label="Opened a listing" value={data.viewed_listing} note={share(data.viewed_listing)} />
        <Tile label="Started checkout" value={data.started_checkout} note={share(data.started_checkout)} />
        <Tile label="Orders" value={data.orders} note={share(data.orders)} />
      </div>

      <DailyVisits daily={data.daily} />

      <div className="cpc-card" style={{ padding: '1.25rem', marginBottom: '1rem', overflowX: 'auto' }}>
        <strong style={{ color: 'var(--navy)', fontSize: '.875rem' }}>Listings</strong>
        {data.listings.length === 0 ? <p className="muted" style={{ marginTop: '.75rem' }}>No listing views yet.</p> : (
          <table style={{ width: '100%', borderCollapse: 'collapse', color: 'var(--navy)', fontSize: '.88rem', marginTop: '.5rem' }}>
            <thead><tr className="muted">
              <th scope="col" style={{ ...head, ...left }}>Listing</th><th scope="col" style={head}>Views</th><th scope="col" style={head}>Checkouts</th><th scope="col" style={head}>Orders</th><th scope="col" style={head}>Free downloads</th>
            </tr></thead>
            <tbody>{data.listings.map(l => (
              <tr key={l.id} style={{ borderTop: '1px solid var(--border-on-cream)' }}>
                <td style={{ ...cell, ...left, minWidth: '180px' }}><a href={`/listing/${l.id}`} style={{ color: 'var(--navy)', fontWeight: 600 }}>{l.title}</a></td>
                <td style={cell}>{l.views}</td>
                <td style={cell}>{l.price > 0 ? l.checkouts : '–'}</td>
                <td style={cell}>{l.price > 0 ? l.orders : '–'}</td>
                <td style={cell}>{l.price > 0 ? '–' : l.downloads}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <div className="cpc-card" style={{ padding: '1.25rem' }}>
        <strong style={{ color: 'var(--navy)', fontSize: '.875rem' }}>Where visits come from</strong>
        {data.sources.length === 0 ? <p className="muted" style={{ marginTop: '.75rem' }}>No visits yet.</p> : (
          <table style={{ width: '100%', borderCollapse: 'collapse', color: 'var(--navy)', fontSize: '.88rem', marginTop: '.5rem' }}>
            <thead><tr className="muted"><th scope="col" style={{ ...head, ...left }}>Source</th><th scope="col" style={head}>Visits</th></tr></thead>
            <tbody>{data.sources.map(s => (
              <tr key={s.source} style={{ borderTop: '1px solid var(--border-on-cream)' }}>
                <td style={{ ...cell, ...left }}>{s.source === 'direct' ? 'Direct or unknown' : s.source}</td>
                <td style={cell}>{s.visits}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        <p className="muted" style={{ fontSize: '.875rem', marginTop: '1rem' }}>
          To see where a shared link worked, add a tag to the end of it, like <code>?utm_source=instagram</code>.
        </p>
      </div>
    </div>
  )
}
