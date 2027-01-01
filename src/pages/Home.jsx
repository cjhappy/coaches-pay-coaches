import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Seo from '../components/Seo'
import { homeSeo } from '../lib/seo'
import SiteNav, { NavSearch } from '../components/SiteNav'
import NewSinceLastVisit from '../components/NewSinceLastVisit'
import RecentlyViewed from '../components/RecentlyViewed'
import TextSize from '../components/TextSize'
import { useListings } from '../lib/listings'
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

      <style>{`


        .sport-pill { display:inline-flex; align-items:center; gap:7px; background: rgba(253,251,84,0.08); border: 1.5px solid rgba(253,251,84,0.35); color: var(--cream); font-family: var(--font-sub); font-size: 13px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; padding: 7px 16px; border-radius: 100px; transition: all .2s; text-decoration: none; }
        .sport-pill:hover { border-color: var(--yellow); background: rgba(253,251,84,0.14); }

        @media (max-width: 640px) { .hero-pills-el { display: none !important; } }
        .sport-card { background: var(--white); border: 2px solid var(--navy); border-radius: 10px; padding: 22px 14px; text-align: center; cursor: pointer; transition: all .2s; color: var(--navy); }
        .sport-card:hover { background: var(--yellow); transform: translateY(-4px); box-shadow: 4px 4px 0 var(--navy); }
        .who-card { background: var(--white); border: 2px solid var(--navy); border-radius: 12px; padding: 28px 22px; transition: all .2s; }
        .who-card:hover { transform: translateY(-3px); box-shadow: 5px 5px 0 var(--navy); }
      `}</style>

      {/* HERO — navy, full-color logo treatment per brand guide */}
      <section style={{ background: 'var(--navy)', marginTop: 'calc(72px + var(--bar))', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 'clamp(34px, 7vh, 76px) 5% clamp(34px, 6vh, 64px)', position: 'relative', overflow: 'hidden' }}>

        <div className="hero-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(253,251,84,0.1)', border: '1.5px solid var(--yellow)', color: 'var(--yellow)', fontFamily: 'var(--font-sub)', fontSize: '.75rem', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', padding: '7px 18px', borderRadius: '100px', marginBottom: 'clamp(14px, 3vh, 30px)', position: 'relative', zIndex: 2 }}>
          Now open to coaches in every sport
        </div>

        <h1 className="hero-h1" style={{ position: 'relative', zIndex: 2, marginBottom: '10px' }}>
          <img src="/cpc-logo-primary.svg" alt="Coaches Pay Coaches" style={{ width: 'min(700px, 95vw)', height: 'auto' }} />
        </h1>

        <img className="hero-sub-el" src="/cpc-tagline-play.svg" alt="Learn. Share. Earn." style={{ width: 'min(440px, 82vw)', height: 'auto', margin: '10px 0 18px', position: 'relative', zIndex: 2 }} />

        <p className="hero-sub-el" style={{ fontSize: 'clamp(15px,1.8vw,18px)', color: 'var(--off)', maxWidth: '580px', margin: '0 auto 24px', lineHeight: 1.6, position: 'relative', zIndex: 2 }}>
          Get practice plans, drills and playbooks from coaches who use them. Or share yours and get paid.
        </p>

        <div className="hero-search hero-sub-el"><NavSearch onSearch={term => navigate('/marketplace?search=' + encodeURIComponent(term))} /></div>

        <div className="hero-btns-el" style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap', position: 'relative', zIndex: 2 }}>
          <Link className="btn btn-green" to="/marketplace">Find a Plan</Link>
          <button className="btn btn-ghost" onClick={startSelling}>Sell Yours</button>
        </div>

        <div className="hero-pills-el" style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '26px', minHeight: '34px', position: 'relative', zIndex: 2 }}>
          {activeSports.slice(0, 6).map(s => (
            <Link key={s} className="sport-pill" to={sportPath(s)}>{s}</Link>
          ))}
        </div>
      </section>

      {/* WHAT'S HERE */}
      <ul className="home-kinds" aria-label="What you'll find">
        {['Practice plans', 'Drills', 'Playbooks', 'Season plans', 'Strength programs'].map(kind => <li key={kind}><img src="/marks/star.svg" alt="" />{kind}</li>)}
      </ul>

      <NewSinceLastVisit />
      <FeaturedResources sports={activeSports} />
      <RecentlyViewed style={{ padding: '70px 5% 0' }} />

      {/* WHY WE STARTED */}
      <section className="home-section" style={{ padding: '90px 5%', maxWidth: '800px', margin: '0 auto', position: 'relative' }}>
        <div className="section-label section-label-on-cream">Why We Started</div>
        <h2 className="section-title">Coaching is a <em className="mark-swipe">community</em></h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', color: 'var(--muted-on-cream)', fontSize: '1.05rem', lineHeight: 1.8 }}>
          <p>
            Coaches spend countless hours building practice plans, drawing up drills, and developing systems that shape young athletes and most of it never leaves a notebook.
          </p>
          <p>
            We built Coaches Pay Coaches so that knowledge doesn't stay stuck in one program. Share what you've built, learn from what other coaches have figured out and get paid when someone finds your work useful.
          </p>
          <p style={{ color: 'var(--navy)', fontWeight: 500 }}>
            Whether you're a youth coach with a practice system that works, a nutritionist with meal plans that fuel performance, or a sports psychologist with mental-game protocols, your knowledge and collaboration has value here.
          </p>
        </div>
        <button className="btn btn-green" style={{ marginTop: '2rem' }} onClick={() => navigate(user ? '/marketplace' : authPath({ signup: true }))}>
          Join the Community
        </button>
      </section>

      {/* HOW IT WORKS */}
      <section className="home-section" style={{ padding: '90px 5%', background: 'var(--navy)', color: 'var(--cream)' }}>
        <div style={{ marginBottom: '52px' }}>
          <div className="section-label">How It Works</div>
          <h2 className="section-title" style={{ color: 'var(--white)' }}>Four steps. <em className="mark-box">Start today.</em></h2>
          <p style={{ color: 'var(--off)', fontSize: '1rem', maxWidth: '500px', lineHeight: 1.7, opacity: .8 }}>Everything you need to learn from other coaches, or share what you know.</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2px', border: '2px solid var(--navy-light)', borderRadius: '12px', overflow: 'hidden', background: 'var(--navy-light)' }}>
          {[
            { num: '1', title: 'Browse the Marketplace', desc: 'Search by sport, category, or keyword. Filter by price and find content that fits your program.' },
            { num: '2', title: 'Purchase Instantly', desc: 'Secure checkout, powered by Stripe. Pay once and get immediate access to your download.' },
            { num: '3', title: 'Download & Use It', desc: 'Access your files anytime from your library. Put it to work with your team right away.' },
            { num: '4', title: 'Share Your Knowledge', desc: 'Create a seller profile, upload your content, and earn when other coaches use it.' },
          ].map((step, i) => (
            <div key={i} style={{ background: 'var(--navy)', padding: '36px 28px', position: 'relative' }}>
              <div style={{ width: '58px', height: '50px', marginBottom: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'url(/marks/ring.svg) center / contain no-repeat', fontFamily: 'var(--font-header)', fontSize: '1.25rem', color: 'var(--white)' }}>{step.num}</div>
              <h3 style={{ fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.25rem', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '10px', color: 'var(--white)' }}>{step.title}</h3>
              <p style={{ color: 'var(--off)', fontSize: '.875rem', lineHeight: 1.65, opacity: .85 }}>{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SPORTS */}
      {activeSports.length > 0 && (
      <div className="home-section" style={{ background: 'var(--cream)', padding: '90px 5%' }}>
        <div className="section-label section-label-on-cream">Browse by Sport</div>
        <h2 className="section-title">Every sport. <em className="mark-swipe">Every level.</em></h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(148px, 1fr))', gap: '10px', marginTop: '48px' }}>
          {activeSports.map(sport => (
            <Link key={sport} className="sport-card" to={sportPath(sport)}>
              <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.9375rem', textTransform: 'uppercase', letterSpacing: '.3px' }}>{sport}</div>
            </Link>
          ))}
        </div>
        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <Link className="btn btn-ghost-dark" to="/marketplace">View All Sports</Link>
        </div>
      </div>
      )}

      {/* WHO IT'S FOR */}
      <section className="home-section" style={{ padding: '90px 5%', background: 'var(--white)' }}>
        <div className="section-label section-label-on-cream">Who It's For</div>
        <h2 className="section-title">Built for everyone <em className="mark-swipe">in the game</em></h2>
        <div className="who-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '16px', marginTop: '48px' }}>
          {[
            { title: 'Youth & Club Coaches', desc: 'Find age-appropriate drills, practice plans, and competitive systems to develop your athletes.' },
            { title: 'High School Coaches', desc: 'Access full season plans, film breakdown tools, and recruiting guidance for your program.' },
            { title: 'Sports Nutritionists', desc: 'Share meal plans, supplement guides, and performance nutrition protocols with athletes and coaches.' },
            { title: 'Sports Psychologists', desc: 'Sell mental performance programs, mindset guides, and focus protocols that elevate performance.' },
            { title: 'Athletic Trainers', desc: 'Share injury-prevention protocols, recovery programs, and strength training resources.' },
            { title: 'PE Teachers', desc: 'Multi-sport drill libraries and beginner-friendly resources built for physical education.' },
            { title: 'Speed & Agility Coaches', desc: 'Sell your proven speed development programs, agility drills, and movement training systems.' },
            { title: 'Strength Coaches', desc: 'Share periodization plans, lifting programs, and performance tracking tools with your community.' },
          ].map(w => (
            <div key={w.title} className="who-card">
              <h3 style={{ fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.1875rem', textTransform: 'uppercase', marginBottom: '8px', color: 'var(--navy)' }}>{w.title}</h3>
              <p style={{ fontSize: '.875rem', color: 'var(--muted-on-cream)', lineHeight: 1.65 }}>{w.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* BECOME A SELLER CTA */}
      <section className="home-section" style={{ background: 'var(--navy)', padding: '90px 5%' }}>
        <div className="seller-cta">
          <div>
            <h2 style={{ fontFamily: 'var(--font-header)', fontWeight: 400, fontSize: 'clamp(32px, 5vw, 56px)', textTransform: 'uppercase', color: 'var(--white)', marginBottom: '22px', lineHeight: 1.2 }}>
              Share your <em className="mark-underline">knowledge</em>
            </h2>
            <p style={{ color: 'var(--off)', fontSize: '1rem', maxWidth: '520px', marginBottom: '32px', lineHeight: 1.7, opacity: .85 }}>
              Every coach, trainer, and sports professional has something worth passing on. Create your profile, upload what you've built, and help other coaches do their jobs better.
            </p>
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
              <button className="btn btn-green" onClick={startSelling}>Become a Seller</button>
              <Link className="btn btn-ghost" to="/marketplace">Browse Resources</Link>
            </div>
          </div>
          <img src="/cpc-checklist-tagline.svg" alt="" loading="lazy" />
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ background: 'var(--navy)', padding: '3rem 5% 1.5rem' }}>
        <div className="footer-inner" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: '2rem', marginBottom: '2rem' }}>
          <div>
            <img src="/cpc-logo-secondary.svg" alt="Coaches Pay Coaches" style={{ width: 'min(100%, 400px)', height: 'auto', marginBottom: '14px' }} />
            <p style={{ color: 'var(--off)', fontSize: '.88rem', lineHeight: 1.6, maxWidth: '280px', opacity: .8 }}>The resource hub for coaches, trainers, and sports professionals. Learn, share, and get paid for what you know.</p>
          </div>

          <div className="footer-col">
            <h2>Browse</h2>
            <ul>
              <li><Link to={'/marketplace'}>Marketplace</Link></li>
              <li><Link to={'/coaches'}>Coaches</Link></li>
              <li><Link to={'/requests'}>Requests</Link></li>
              <li><Link to={user ? '/dashboard' : authPath({ signup: true })}>{user ? 'Dashboard' : 'Sign Up'}</Link></li>
              <li><a href="/onboarding-guide.pdf" target="_blank" rel="noopener">Getting Started Guide</a></li>
              <li><Link to={'/find-order'}>Lost Your Download?</Link></li>
            </ul>
          </div>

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
          <div style={{ display: 'flex', gap: '1.5rem' }}>
            <Link className="footer-small" to={'/terms'}>Terms</Link>
            <Link className="footer-small" to={'/privacy'}>Privacy</Link>
            <Link className="footer-small" to={'/refunds'}>Refunds</Link>
            <a className="footer-small" href="mailto:cjhappy@coachespaycoaches.org,cgiordano@coachespaycoaches.org">Contact</a>
          </div>
        </div>
        <TextSize />
      </footer>
    </div>
  )
}
