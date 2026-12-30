import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getReadySellerIds, buyableFilter } from '../lib/buyable'
import { getRecent } from '../lib/visitor'
import { CARD_FIELDS } from './ResourceCard'

export default function RecentlyViewed({ style }) {
  const [listings, setListings] = useState([])

  useEffect(() => {
    const ids = getRecent().slice(0, 4)
    if (!ids.length) return
    async function load() {
      const { data } = await supabase.from('listings').select(CARD_FIELDS).in('id', ids).or(buyableFilter(await getReadySellerIds()))
      setListings((data || []).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)))
    }
    load().catch(err => console.error('Could not load recently viewed:', err.message))
  }, [])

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
