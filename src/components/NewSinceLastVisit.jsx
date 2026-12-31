import { useListings } from '../lib/listings'
import { getLastVisit } from '../lib/visitor'
import ResourceCard from './ResourceCard'

// Only for returning visitors, and only when something was actually posted
export default function NewSinceLastVisit() {
  const { listings: all } = useListings()
  const last = getLastVisit()
  const listings = last && all ? all.filter(l => new Date(l.created_at) > last).slice(0, 3) : []

  if (listings.length === 0) return null
  return (
    <section className="cream-page" style={{ padding: '70px 5% 0' }}>
      <h2 className="shelf-title">New since your last visit</h2>
      <div className="resource-grid" style={{ marginTop: '20px' }}>{listings.map(l => <ResourceCard key={l.id} listing={l} />)}</div>
    </section>
  )
}
