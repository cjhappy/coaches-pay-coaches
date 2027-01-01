import { Link } from 'react-router-dom'
import { useFounding } from '../lib/founding'

// Asks coaches to post. While there are founding spots left, that's the
// reason to do it now. Once they're gone it goes back to the usual words.
export default function HomeFounding({ onStart }) {
  const { left, full } = useFounding()
  return (
    <section className="home-section home-founding">
      <div className="seller-cta">
        <div>
          <h2>{full ? <>Share your <em className="mark-underline">knowledge</em></> : <>Be an <em className="mark-underline">original</em> coach</>}</h2>
          <p>Somewhere a parent just got handed a whistle and has practice on Tuesday. The plan you've run for years is exactly what they need. Post it, help them out, and get paid.</p>
          {!full && <p><strong>The first 50 coaches to post get the Original Coach badge for good.</strong>{left > 0 && <> {left} {left === 1 ? 'spot' : 'spots'} left.</>}</p>}
          <div className="hero-btns">
            <button type="button" className="btn btn-green" onClick={onStart}>Start Selling</button>
            <Link className="btn btn-ghost" to={full ? '/marketplace' : '/original'}>{full ? 'Browse Resources' : 'See Who\'s In'}</Link>
          </div>
        </div>
        <img src="/cpc-checklist-tagline.svg" alt="" loading="lazy" />
      </div>
    </section>
  )
}
