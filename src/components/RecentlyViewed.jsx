import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useListings } from '../lib/listings'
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
            <img src={l.thumbnail_url || '/cpc-icon-play.svg'} alt="" className={l.thumbnail_url ? '' : 'placeholder'} loading="lazy" />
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
