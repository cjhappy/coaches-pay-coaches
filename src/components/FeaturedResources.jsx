import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getReadySellerIds, buyableFilter } from '../lib/buyable'
import { getSport, saveSport } from '../lib/visitor'
import ResourceCard, { CARD_FIELDS } from './ResourceCard'

const COUNT = 6

// The visitor's sport first, then best sellers, then the newest listings
export default function FeaturedResources({ sports }) {
  const navigate = useNavigate()
  const [pool, setPool] = useState([])
  const [ranking, setRanking] = useState([])
  const [sport, setSport] = useState(getSport)
  const picked = sports.includes(sport) ? sport : null

  useEffect(() => {
    let current = true
    async function load() {
      const filter = buyableFilter(await getReadySellerIds())
      const query = () => supabase.from('listings').select(CARD_FIELDS).or(filter).order('created_at', { ascending: false })
      const { data: ranked, error } = await supabase.rpc('best_selling_listings', { max_results: 24 })
      if (error) console.error('Could not load best sellers:', error.message)
      const ids = (ranked || []).map(r => r.listing_id)
      const results = await Promise.all([
        query().limit(COUNT * 2),
        ids.length ? query().in('id', ids) : { data: [] },
        picked ? query().eq('sport', picked).limit(COUNT) : { data: [] },
      ])
      if (!current) return
      setRanking(ids)
      setPool([...new Map(results.flatMap(r => r.data || []).map(l => [l.id, l])).values()])
    }
    load().catch(err => console.error('Could not load featured resources:', err.message))
    return () => { current = false }
  }, [picked])

  function pick(next) {
    const value = next === picked ? null : next
    setSport(value)
    saveSport(value)
  }

  if (pool.length === 0) return null

  const rank = l => { const i = ranking.indexOf(l.id); return i === -1 ? Infinity : i }
  const shown = [...pool].sort((a, b) =>
    (b.sport === picked) - (a.sport === picked) ||
    (rank(a) === rank(b) ? new Date(b.created_at) - new Date(a.created_at) : rank(a) - rank(b))
  ).slice(0, COUNT)

  return (
    <section className="cream-page" style={{ padding: '90px 5% 0' }}>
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
      <div className="resource-grid">{shown.map(l => <ResourceCard key={l.id} listing={l} />)}</div>
      <div style={{ textAlign: 'center', marginTop: '2rem' }}>
        <button className="btn btn-ghost-dark" onClick={() => navigate(picked ? '/marketplace?sport=' + encodeURIComponent(picked) : '/marketplace')}>{picked ? `See All ${picked} →` : 'See All Resources →'}</button>
      </div>
    </section>
  )
}
