import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Seo from '../components/Seo'
import { homeSeo } from '../lib/seo'
import SiteNav, { NavSearch } from '../components/SiteNav'
import NewSinceLastVisit from '../components/NewSinceLastVisit'
import RecentlyViewed from '../components/RecentlyViewed'
import TextSize from '../components/TextSize'
import { useListings } from '../lib/listings'
import HomeCoaches from '../components/HomeCoaches'
import FeaturedResources from '../components/FeaturedResources'
import { sportPath } from '../lib/catalog'
import { authPath } from '../lib/authPath'

export default function Home() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { listings } = useListings()
  const startSelling = () => navigate(user ? '/seller' : authPath({ sell: true, next: '/seller' }))

  // Sports with at least one listing a visitor can actually get, most first
  const counts = {}
  for (const { sport } of listings || []) if (sport) counts[sport] = (counts[sport] || 0) + 1
  const activeSports = Object.keys(counts).sort((a, b) => counts[b] - counts[a])

  return (
    <div style={{ background: 'var(--cream)', minHeight: '100vh', overflowX: 'hidden' }}>
      <Seo page={homeSeo()} />

      {/* NAV */}
      <SiteNav active="home" />

      {/* HERO — navy, full-color logo treatment per brand guide */}
      <section style={{ background: 'var(--navy)', marginTop: 'calc(72px + var(--bar))', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 'clamp(34px, 7vh, 76px) 5% clamp(34px, 6vh, 64px)', position: 'relative', overflow: 'hidden' }}>

        <div className="hero-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(253,251,84,0.1)', border: '1.5px solid var(--yellow)', color: 'var(--yellow)', fontFamily: 'var(--font-sub)', fontSize: '.75rem', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', padding: '7px 18px', borderRadius: '100px', marginBottom: 'clamp(14px, 3vh, 30px)', position: 'relative', zIndex: 2 }}>
          Built for youth coaches
        </div>

        <h1 className="hero-h1" style={{ position: 'relative', zIndex: 2, marginBottom: '10px' }}>
          <img src="/cpc-logo-primary.svg" alt="Coaches Pay Coaches" style={{ width: 'min(580px, 95vw)', height: 'auto' }} />
        </h1>

        <img className="hero-sub-el" src="/cpc-tagline-play.svg" alt="Learn. Share. Earn." style={{ width: 'min(330px, 72vw)', height: 'auto', margin: '6px 0 16px', position: 'relative', zIndex: 2 }} />

        <p className="hero-lead">Coaching a youth team? <span>Walk in with a plan.</span></p>

        <p className="hero-sub-el" style={{ fontSize: 'clamp(16px,1.8vw,18px)', color: 'var(--off)', maxWidth: '580px', margin: '0 auto 24px', lineHeight: 1.6, position: 'relative', zIndex: 2 }}>
          No experience needed. Get practice plans, drills and playbooks made by real coaches.
        </p>

        <div className="hero-search hero-sub-el"><NavSearch onSearch={term => navigate('/marketplace?search=' + encodeURIComponent(term))} /></div>

        <div className="hero-btns-el" style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap', position: 'relative', zIndex: 2 }}>
          <Link className="btn btn-green" to="/marketplace">Find a Plan</Link>
          <button className="btn btn-ghost" onClick={startSelling}>Sell Yours</button>
        </div>
      </section>

      {/* WHAT'S HERE */}
      <ul className="home-kinds" aria-label="What you'll find">
        {['Practice plans', 'Drills', 'Playbooks', 'Strength programs', 'Nutrition'].map(kind => <li key={kind}><img src="/marks/star.svg" alt="" />{kind}</li>)}
      </ul>

      <NewSinceLastVisit />
      <FeaturedResources sports={activeSports} />
      <RecentlyViewed style={{ padding: '70px 5% 0' }} />

      <HomeCoaches />

      {/* HOW IT WORKS */}
      <section className="home-section" style={{ padding: '80px 5%', background: 'var(--navy)', color: 'var(--cream)' }}>
        <h2 className="section-title" style={{ color: 'var(--white)' }}>Four steps. <em className="mark-box">Start today.</em></h2>
        <ol className="home-steps">
          {[
            ['Find a plan', 'Pick your sport, or tell coaches how old your kids are.'],
            ['Buy it', 'Pay once by card. Some are free.'],
            ['Run it', 'Print it or open it on your phone at practice.'],
            ['Share yours', 'Once you find what works, post it and get paid.'],
          ].map(([title, text], i) => <li key={title}><b aria-hidden="true">{i + 1}</b><div><h3>{title}</h3><p>{text}</p></div></li>)}
        </ol>
      </section>

      {/* BECOME A SELLER CTA */}
      <section className="home-section" style={{ background: 'var(--navy)', padding: '80px 5%', borderTop: '1px solid rgba(210,209,196,.25)' }}>
        <div className="seller-cta">
          <div>
            <h2 style={{ fontFamily: 'var(--font-header)', fontWeight: 400, fontSize: 'clamp(32px, 5vw, 56px)', textTransform: 'uppercase', color: 'var(--white)', marginBottom: '22px', lineHeight: 1.2 }}>
              Share your <em className="mark-underline">knowledge</em>
            </h2>
            <p style={{ color: 'var(--off)', fontSize: '1rem', maxWidth: '520px', marginBottom: '32px', lineHeight: 1.7, opacity: .85 }}>
              Somewhere a parent just got handed a whistle and has practice on Tuesday. The plan you've run for years is exactly what they need. Post it, help them out, and get paid.
            </p>
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
              <button className="btn btn-green" onClick={startSelling}>Start Selling</button>
              <Link className="btn btn-ghost" to="/marketplace">Browse Resources</Link>
            </div>
          </div>
          <img src="/cpc-checklist-tagline.svg" alt="" loading="lazy" />
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ background: 'var(--navy)', padding: '3rem 5% 1.5rem' }}>
        <div className="footer-inner" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr', gap: '2rem', marginBottom: '2rem' }}>
          <div>
            <img src="/cpc-logo-secondary.svg" alt="Coaches Pay Coaches" style={{ width: 'min(100%, 400px)', height: 'auto', marginBottom: '14px' }} />
            <p style={{ color: 'var(--off)', fontSize: '.88rem', lineHeight: 1.6, maxWidth: '280px', opacity: .8 }}>Practice plans, drills and playbooks for youth coaches, made by real coaches.</p>
          </div>

          <div className="footer-col">
            <h2>Browse</h2>
            <ul>
              <li><Link to={'/marketplace'}>All Resources</Link></li>
              <li><Link to={'/coaches'}>Coaches</Link></li>
              <li><Link to={'/requests'}>Requests</Link></li>
              <li><Link to={user ? '/dashboard' : authPath({ signup: true })}>{user ? 'Dashboard' : 'Sign Up'}</Link></li>
              <li><a href="/onboarding-guide.pdf" target="_blank" rel="noopener">Getting Started Guide</a></li>
              <li><Link to={'/find-order'}>Lost Your Download?</Link></li>
            </ul>
          </div>

          {activeSports.length > 0 && <div className="footer-col">
            <h2>Sports</h2>
            <ul>{activeSports.slice(0, 8).map(s => <li key={s}><Link to={sportPath(s)}>{s}</Link></li>)}</ul>
          </div>}

          <div className="footer-col">
            <h2>Sellers</h2>
            <ul>
              <li><button type="button" onClick={startSelling}>Start Selling</button></li>
              <li><Link to={'/seller'}>My Store</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h2>Company</h2>
            <ul>
              <li><Link to={'/terms'}>Terms of Service</Link></li>
              <li><Link to={'/privacy'}>Privacy Policy</Link></li>
              <li><Link to={'/refunds'}>Refund Policy</Link></li>
              <li><a href="mailto:cjhappy@coachespaycoaches.org,cgiordano@coachespaycoaches.org">Contact</a></li>
            </ul>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ color: 'var(--off)', fontSize: '.875rem', opacity: .9 }}>© {new Date().getFullYear()} <em style={{ color: 'var(--yellow)', fontStyle: 'normal' }}>Coaches Pay Coaches</em>. Built for coaches, by coaches.</div>
        </div>
        <TextSize />
      </footer>
    </div>
  )
}
