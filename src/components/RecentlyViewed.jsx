import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useListings } from '../lib/listings'
import Cover from './Cover'
import { getRecent } from '../lib/visitor'

export default function RecentlyViewed({ style }) {
  const { listings: all } = useListings()
  const [ids] = useState(() => getRecent().slice(0, 4))
  const listings = ids.map(id => all?.find(l => l.id === id)).filter(Boolean)

  if (listings.length === 0) return null
  return (
    <section className="cream-page" style={style}>
      <h2 className="shelf-title">Recently viewed</h2>
      <div className="recent-grid">
        {listings.map(l => (
          <Link key={l.id} to={`/listing/${l.id}`} className="recent-item">
            <div className="row-cover"><Cover listing={l} /></div>
            <span>
              <strong>{l.title}</strong>
              <span>{l.price === 0 ? 'Free' : '$' + Number(l.price).toFixed(2)}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
