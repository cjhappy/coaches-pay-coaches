import { Link } from 'react-router-dom'
import { teamTitle } from '../lib/founders'
import Avatar from './Avatar'
import { RatingLine } from './SellerCard'
import { useListings, sellerStats } from '../lib/listings'
import { coachPath } from '../lib/handle'

const SHOWN = 4

// The people behind the resources: coaches with a photo first, then whoever
// has shared the most. Built from the listings, so it asks for nothing extra.
export default function HomeCoaches() {
  const { listings } = useListings()
  const coaches = new Map()
  for (const l of listings || []) {
    if (!l.profiles?.full_name) continue
    const c = coaches.get(l.seller_id) || { ...l.profiles, id: l.seller_id, count: 0, sports: {} }
    c.count++
    c.sports[l.sport] = (c.sports[l.sport] || 0) + 1
    coaches.set(c.id, c)
  }
  const shown = [...coaches.values()].sort((a, b) => !!b.avatar_url - !!a.avatar_url || b.count - a.count).slice(0, SHOWN)
  if (!shown.length) return null
  const topSports = c => Object.keys(c.sports).sort((a, b) => c.sports[b] - c.sports[a]).slice(0, 2).join(', ')

  return (
    <section className="home-section home-coaches">
      <h2 className="section-title">Coaching is a <em className="mark-swipe">community</em></h2>
      <p>Coaches spend countless hours building practice plans and drills, and most of it never leaves a notebook. These coaches are sharing theirs, so new coaches don't have to start from zero.</p>
      <ul>
        {shown.map(c => (
          <li key={c.id}>
            <Link to={coachPath(c)}>
              <span className="home-coach-photo"><Avatar url={c.avatar_url} name={c.full_name} size={128} radius={999} /><img src="/marks/ring.svg" alt="" /></span>
              <strong>{c.full_name}</strong>
              {teamTitle(c) && <span className="verified team">{teamTitle(c)}</span>}
              <span>{topSports(c)}</span>
              <RatingLine stats={sellerStats(listings, c.id)} />
              <small>{c.count} {c.count === 1 ? 'resource' : 'resources'}</small>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="btn btn-ghost-dark" to="/coaches">Meet the Coaches</Link>
    </section>
  )
}
