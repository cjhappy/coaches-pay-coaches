import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FAQ, FEE_EXAMPLES } from '../lib/faq'
import { aboutSeo } from '../lib/seo'
import Seo from '../components/Seo'
import JoinList from '../components/JoinList'
import SiteNav from '../components/SiteNav'

export default function About() {
  // Links like /about#fees go straight to that part
  const { hash } = useLocation()
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])

  return (
    <div className="page-body cream-page">
      <Seo page={aboutSeo()} />
      <SiteNav active="about" />
      <header className="page-top">
        <h1>About <span className="mark-swipe">us</span></h1>
        <p>A place for youth coaches to get plans that work, from coaches who've run them.</p>
      </header>

      <div className="dash-body about-body">
        <section>
          <h2 className="coach-heading">Why we <em className="mark-swipe">built this</em></h2>
          <p>Coaches spend countless hours building practice plans and drawing up drills, and most of it never leaves a notebook. Meanwhile, a parent who just said yes to coaching is up late trying to figure out Tuesday's practice.</p>
          <p>Coaches Pay Coaches connects the two. Share what works for your team and get paid for it. Or get a plan from a coach who's already run it.</p>
          <p>It's run by <Link className="text-link" to="/coach-giordano">Chris Giordano</Link>, the owner, and <Link className="text-link" to="/cjhappy">CJ Happy</Link>, the chief operating officer.</p>
          <div className="post-buttons">
            <Link className="btn btn-green" to="/marketplace">Find a Plan</Link>
            <Link className="btn btn-ghost-dark" to="/original">Become an Original Coach</Link>
          </div>
        </section>

        <section className="cpc-card about-fee" id="fees">
          <h2>What selling costs</h2>
          <p>It's free to join and free to post. When something sells, we keep <strong>12% plus $0.99</strong>.</p>
          <table>
            <thead><tr><th scope="col">Your price</th><th scope="col">You keep</th></tr></thead>
            <tbody>{FEE_EXAMPLES.map(f => <tr key={f.price}><td>{f.price}</td><td>{f.keep}</td></tr>)}</tbody>
          </table>
          <p>Buyers pay the price they see. The fee comes out of the sale.</p>
        </section>

        <section id="questions" className="about-faq">
          <h2 className="coach-heading">Common <em className="mark-swipe">questions</em></h2>
          {FAQ.map(({ group, items }) => (
            <div key={group}>
              <h3>{group}</h3>
              {items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          ))}
          <JoinList />
          <p className="about-more">Still stuck? <a className="text-link" href="mailto:cjhappy@coachespaycoaches.org,cgiordano@coachespaycoaches.org">Email us</a>, or open the <a className="text-link" href="/onboarding-guide.pdf" target="_blank" rel="noopener">Getting Started Guide</a>.</p>
        </section>
      </div>
    </div>
  )
}
