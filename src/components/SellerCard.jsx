import { Link } from 'react-router-dom'
import CoachBadge, { BadgeNote } from './CoachBadge'
import Avatar from './Avatar'
import { coachPath } from '../lib/handle'
import { useSellerStats } from '../lib/listings'

export const RatingLine = ({ stats, style }) => stats.reviews > 0 && (
  <span className="rating-line" style={style}><span aria-hidden="true">★</span> {stats.rating.toFixed(1)} <small>({stats.reviews} {stats.reviews === 1 ? 'review' : 'reviews'})</small></span>
)

// Who made this, and why to trust them
export default function SellerCard({ listing }) {
  const seller = listing.profiles
  const stats = useSellerStats(listing.seller_id)
  if (!seller?.full_name) return null
  const coach = { ...seller, id: listing.seller_id }
  return (
    <>
    <Link className="seller-card" to={coachPath({ id: listing.seller_id, handle: seller.handle })}>
      <Avatar url={seller.avatar_url} name={seller.full_name} size={52} radius={12} />
      <span>
        <small>Made by</small>
        <strong>{seller.full_name}</strong>
        <span className="seller-facts">
          <CoachBadge coach={coach} />
          <RatingLine stats={stats} />
          {stats.count > 0 && <span>{stats.count} {stats.count === 1 ? 'resource' : 'resources'}</span>}
        </span>
      </span>
      <span className="seller-more" aria-hidden="true">View profile</span>
    </Link>
    <BadgeNote coach={coach} />
    </>
  )
}
