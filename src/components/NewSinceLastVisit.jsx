import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { getReadySellerIds, buyableFilter } from '../lib/buyable'
import { getLastVisit } from '../lib/visitor'
import ResourceCard, { CARD_FIELDS } from './ResourceCard'

// Only for returning visitors, and only when something was actually posted
export default function NewSinceLastVisit() {
  const [listings, setListings] = useState([])

  useEffect(() => {
    const last = getLastVisit()
    if (!last) return
    async function load() {
      const { data } = await supabase.from('listings').select(CARD_FIELDS)
        .or(buyableFilter(await getReadySellerIds()))
        .gt('created_at', new Date(last).toISOString())
        .order('created_at', { ascending: false }).limit(3)
      setListings(data || [])
    }
    load().catch(err => console.error('Could not load new listings:', err.message))
  }, [])

  if (listings.length === 0) return null
  return (
    <section className="cream-page" style={{ padding: '70px 5% 0' }}>
      <h2 className="shelf-title">New since your last visit</h2>
      <div className="resource-grid" style={{ marginTop: '20px' }}>{listings.map(l => <ResourceCard key={l.id} listing={l} />)}</div>
    </section>
  )
}
