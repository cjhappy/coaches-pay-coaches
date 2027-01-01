import { teamTitle, teamNote } from '../lib/founders'
import { isFounding } from '../lib/founding'

// What "Verified" means, in one place. CJ or Chris has talked with everyone
// who has it, so only turn it on in Admin after doing that.
export const VERIFIED_MEANS = "we've talked with this coach ourselves."

export default function CoachBadge({ coach }) {
  const title = teamTitle(coach)
  return (
    <>
      {title ? <span className="verified team">{title}</span> : coach?.verified && <span className="verified" title={'Verified: ' + VERIFIED_MEANS}>✓ Verified</span>}
      {isFounding(coach) && <span className="verified founding" title={`One of the first 100 coaches to post here. No. ${coach.founding_number}.`}><span aria-hidden="true">★</span> Founding Coach</span>}
    </>
  )
}

// The line that explains the badge, for a page about one coach or listing
export function BadgeNote({ coach, className = 'badge-note' }) {
  if (teamTitle(coach)) return <p className={className}><strong>{teamTitle(coach)}:</strong> {coach.full_name?.split(' ')[0]} {teamNote(coach)}</p>
  return coach?.verified ? <p className={className}><strong>✓ Verified:</strong> {VERIFIED_MEANS}</p> : null
}
