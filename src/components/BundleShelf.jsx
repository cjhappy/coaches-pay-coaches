import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getBundles, money } from '../lib/bundles'

export function BundleCard({ bundle }) {
  return (
    <Link to={'/bundle/' + bundle.id} className="cpc-card bundle-card">
      <h3>{bundle.title}</h3>
      <ul>
        {bundle.items.slice(0, 4).map(l => <li key={l.id}>{l.title}</li>)}
        {bundle.items.length > 4 && <li>and {bundle.items.length - 4} more</li>}
      </ul>
      <div className="bundle-price"><span className="price-tag">{money(bundle.price)}</span><span>Save {money(bundle.saves)}</span></div>
    </Link>
  )
}

// Shows bundles that can be bought. Renders nothing if there are none.
export default function BundleShelf({ title, sellerId, listingId, sport, limit = 3, style }) {
  const [bundles, setBundles] = useState([])
  useEffect(() => {
    let current = true
    getBundles({ sellerId }).then(all => { if (current) setBundles(all) }).catch(err => console.error('Could not load bundles:', err.message))
    return () => { current = false }
  }, [sellerId])

  const shown = bundles.filter(b => b.forSale
    && (!listingId || b.items.some(l => l.id === listingId))
    && (!sport || b.items.some(l => l.sport === sport))).slice(0, limit)
  if (!shown.length) return null
  return (
    <section style={style}>
      <h2 className="shelf-title">{title}</h2>
      <div className="bundle-grid">{shown.map(b => <BundleCard key={b.id} bundle={b} />)}</div>
    </section>
  )
}
