import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useListings } from '../lib/listings'
import { useBestSellers, featuredOrder } from '../lib/ranking'
import { getSport, saveSport } from '../lib/visitor'
import YouthAsk from './YouthAsk'
import ResourceCard from './ResourceCard'

const COUNT = 8

// The visitor's sport first, then best sellers, then a mix of coaches
export default function FeaturedResources({ sports }) {
  const navigate = useNavigate()
  const { listings } = useListings()
  const best = useBestSellers()
  const [sport, setSport] = useState(getSport)
  const picked = sports.includes(sport) ? sport : null

  function pick(next) {
    const value = next === picked ? null : next
    setSport(value)
    saveSport(value)
  }

  if (!listings?.length || !best) return null

  const ordered = featuredOrder(listings, best)
  const shown = [...ordered].sort((a, b) => (b.sport === picked) - (a.sport === picked)).slice(0, COUNT)

  return (
    <section className="cream-page" style={{ padding: 'clamp(40px, 6vw, 80px) 5% 0' }}>
      <div className="section-label section-label-on-cream">{picked ? 'Picked for You' : 'Featured Resources'}</div>
      <h2 className="section-title">{picked ? <>For <em className="mark-swipe">{picked}</em> coaches</> : <>What coaches are <em className="mark-swipe">sharing</em></>}</h2>
      {sports.length > 1 && (
        <div role="group" aria-label="What do you coach?" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '20px' }}>
          <span style={{ color: 'var(--navy)', fontWeight: 600, fontSize: '.95rem', marginRight: '4px' }}>What do you coach?</span>
          {sports.map(s => (
            <button type="button" key={s} className="sport-choice" aria-pressed={s === picked} onClick={() => pick(s)}>{s}</button>
          ))}
        </div>
      )}
      <div className="rgrid" style={{ marginTop: '24px' }}>{shown.map(l => <ResourceCard key={l.id} listing={l} />)}</div>
      <div style={{ textAlign: 'center', marginTop: '2rem' }}>
        <button className="btn btn-ghost-dark" onClick={() => navigate(picked ? '/marketplace?sport=' + encodeURIComponent(picked) : '/marketplace')}>{picked ? `See All ${picked}` : 'See All Resources'}</button>
      </div>
      <YouthAsk sport={picked} />
    </section>
  )
}
