import { useBadges } from '../lib/badges'

export function ListingBadges({ listing, style }) {
  const { bestSeller, isNew } = useBadges(listing)
  if (!bestSeller && !isNew) return null
  return (
    <div className="listing-badges" style={style}>
      {bestSeller && <span className="listing-badge best"><img src="/marks/star.svg" alt="" />Best Seller</span>}
      {isNew && !bestSeller && <span className="listing-badge new">New</span>}
    </div>
  )
}

export function BuyerCount({ listing, style }) {
  const { buyers } = useBadges(listing)
  if (!buyers) return null
  return <p className="muted" style={{ fontSize: '.875rem', fontWeight: 600, ...style }}>Bought by {buyers}+ coaches</p>
}
