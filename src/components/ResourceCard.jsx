import { Link } from 'react-router-dom'
import { VERIFIED_MEANS } from './CoachBadge'
import { teamTitle } from '../lib/founders'
import { forYouth } from '../lib/youth'
import Avatar from './Avatar'
import Cover from './Cover'
import SaveButton from './SaveButton'
import { ListingBadges, BuyerCount } from './ListingBadges'
import { coachPath } from '../lib/handle'

// The one card for a listing, used everywhere. The whole card opens it.
export default function ResourceCard({ listing: l, save = false, label }) {
  const coach = l.profiles
  return (
    <article className="cpc-card rcard">
      <Cover listing={l} />
      <div className="rcard-flags">{label ? <span className="listing-badge best">{label}</span> : <ListingBadges listing={l} />}</div>
      {save && <div className="rcard-save"><SaveButton listingId={l.id} size="small" /></div>}
      <div className="rcard-body">
        <p className="rcard-kind">{l.sport}<span> · {l.category}</span></p>
        <h3><Link to={'/listing/' + l.id}>{l.title}</Link></h3>
        {l.reviewCount > 0 && <p className="rcard-stars"><span aria-hidden="true">★</span> {l.avgRating.toFixed(1)} <small>({l.reviewCount}<span className="sr-only"> {l.reviewCount === 1 ? 'review' : 'reviews'}</span>)</small></p>}
        {forYouth(l) && <p className="rcard-youth">For youth teams</p>}
        <BuyerCount listing={l} />
        <div className="rcard-foot">
          {coach?.full_name
            ? <Link className="rcard-coach" to={coachPath({ id: l.seller_id, handle: coach.handle })}><Avatar url={coach.avatar_url} name={coach.full_name} size={26} radius={7} /><span>{coach.full_name}{coach.verified && !teamTitle({ id: l.seller_id }) && <span title={'Verified: ' + VERIFIED_MEANS}> ✓</span>}</span></Link>
            : <span />}
          <strong>{l.price === 0 ? 'Free' : '$' + Number(l.price).toFixed(2)}</strong>
        </div>
      </div>
    </article>
  )
}
