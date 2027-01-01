import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useFounding, FOUNDING_SPOTS, isFounding } from '../lib/founding'
import { teamTitle } from '../lib/founders'
import { coachPath } from '../lib/handle'
import { authPath } from '../lib/authPath'
import { foundingSeo, SITE } from '../lib/seo'
import Seo from '../components/Seo'
import SiteNav from '../components/SiteNav'
import Avatar from '../components/Avatar'
import ShareButton from '../components/ShareButton'

// Who the first 100 coaches are, what they get, and how to become one
export default function Founding() {
  const { user, profile } = useAuth()
  const { coaches, left, full, failed } = useFounding()
  // Right after someone's first post, the list knows before their saved profile does
  const mine = coaches?.find(c => c.id === user?.id) || (isFounding(profile) ? profile : null)
  const join = user ? '/seller?new=1' : authPath({ sell: true, next: '/seller?new=1' })

  return (
    <div className="page-body cream-page">
      <Seo page={foundingSeo()} />
      <SiteNav active="founding" />
      <header className="page-top founding-top">
        <h1>Founding <span className="mark-swipe">coaches</span></h1>
        <p>{full ? 'The first 100 coaches to post on Coaches Pay Coaches. All 100 spots are taken.' : 'Be one of the first 100 coaches to post on Coaches Pay Coaches, and you\'re a Founding Coach for good.'}</p>
        {left > 0 && <p className="spots-left"><strong>{left}</strong> of {FOUNDING_SPOTS} spots left</p>}
        {mine ? (
          <div className="founding-mine">
            <p><strong>You're in, Coach.</strong> You're Founding Coach No. {mine.founding_number}.</p>
            <ShareButton className="btn btn-green" label="Share My Page" url={SITE + coachPath(mine)} title={mine.full_name} />
          </div>
        ) : !full && <div className="founding-go"><Link className="btn btn-green" to={join}>{user ? 'Post Something' : 'Join and Post'}</Link></div>}
      </header>

      <div className="dash-body founding-body">
        {!full && (
          <div className="founding-two">
            <section>
              <h2 className="coach-heading">What you <em className="mark-swipe">get</em></h2>
              <ul className="founding-gets">
                <li><strong>The badge, for good</strong> "Founding Coach" shows on your page and on everything you post.</li>
                <li><strong>A spot on this page</strong> Your photo, your number and a link to your page.</li>
                <li><strong>A say in what we build</strong> Tell CJ and Chris what would help you, and we'll listen.</li>
              </ul>
            </section>
            <section>
              <h2 className="coach-heading">How to get <em className="mark-swipe">in</em></h2>
              <ol className="founding-steps">
                <li><strong>Sign up</strong> It's free and takes a minute.</li>
                <li><strong>Post one thing you made</strong> A practice plan, a drill sheet or a playbook. Use a PDF or photos of your notes. Make it free or set a price.</li>
                <li><strong>That's it</strong> Your badge shows up right away.</li>
              </ol>
              <p className="founding-fee">Posting is free. When something sells, we keep 12% plus $0.99. That's the same for every coach. <Link className="text-link" to="/about#questions">Questions?</Link></p>
            </section>
          </div>
        )}

        <section>
          <h2 className="coach-heading">Who's <em className="mark-swipe">in</em></h2>
          {!coaches && <p className="muted">{failed ? "The list didn't load. Check your connection and refresh the page." : 'Loading...'}</p>}
          {coaches?.length === 0 && <p className="muted">Nobody yet. No. 1 is open.</p>}
          {coaches?.length > 0 && <ul className="founding-list">
            {coaches.map(c => (
              <li key={c.id}>
                <Link to={coachPath(c)}>
                  <Avatar url={c.avatar_url} name={c.full_name} size={72} radius={999} />
                  <span>
                    <small>No. {c.founding_number}</small>
                    <strong>{c.full_name}</strong>
                    {(teamTitle(c) || c.main_sport) && <span>{teamTitle(c) ? `${teamTitle(c)}, Coaches Pay Coaches` : c.main_sport}</span>}
                  </span>
                </Link>
              </li>
            ))}
            {!full && !mine && <li><Link className="founding-open" to={join}><b aria-hidden="true">+</b><span><small>No. {coaches.at(-1).founding_number + 1}</small><strong>This could be you</strong></span></Link></li>}
          </ul>}
        </section>
      </div>
    </div>
  )
}
