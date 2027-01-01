import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { useListings } from '../lib/listings'
import { featuredOrder, useBestSellers } from '../lib/ranking'
import { SPORTS } from '../lib/catalog'
import { AGES } from '../lib/highlights'
import { COACH_ROLES, starterBio } from '../lib/aboutCoach'
import { markSetupSeen, rememberPlace, savedPlace } from '../lib/arrival'
import { saveSport } from '../lib/visitor'
import { useFounding } from '../lib/founding'
import { coachPath } from '../lib/handle'
import SiteNav from '../components/SiteNav'
import AvatarUploader from '../components/AvatarUploader'
import ResourceCard from '../components/ResourceCard'
import Pills from '../components/Pills'

const COMMON = ['Basketball', 'Football', 'Soccer', 'Baseball', 'Softball', 'Volleyball', 'Hockey', 'Lacrosse']
const BIO_LIMIT = 300

// Where someone goes right after turning on their account. Everyone says what
// they coach. Then a buyer sees plans for their team, and a seller fills in
// their page and posts something. Each answer is saved as they go, and any
// step can be skipped.
export default function Welcome() {
  const { profile, setProfile } = useAuth()
  const navigate = useNavigate()
  const sells = profile?.role === 'seller' || profile?.role === 'both'
  const buys = profile?.role !== 'seller'
  const steps = sells ? ['team', 'page', 'ready'] : ['team', 'ready']
  const { left } = useFounding()
  const [step, setStep] = useState(0)
  const [sport, setSport] = useState(profile?.main_sport || '')
  const [ages, setAges] = useState(profile?.team_ages || [])
  const [role, setRole] = useState(profile?.coach_role || '')
  const [town, setTown] = useState(profile?.town || '')
  const [bio, setBio] = useState(profile?.bio || '')
  const [wroteBio, setWroteBio] = useState(!!profile?.bio?.trim())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [place] = useState(savedPlace)
  const heading = useRef(null)
  const moved = useRef(false)
  const name = profile?.full_name?.trim().split(/\s+/)[0]
  const at = steps[step]

  useEffect(() => { if (profile?.id) markSetupSeen(profile.id) }, [profile?.id])
  useEffect(() => {
    if (!moved.current) return
    window.scrollTo({ top: 0, behavior: 'instant' })
    heading.current?.focus({ preventScroll: true })
  }, [step])
  useEffect(() => { setError(null) }, [sport, ages, role, town, bio])

  // Written for them from what they tapped, until they change it themselves
  const about = wroteBio ? bio : role || town.trim() ? starterBio({ role, sport, ages, town }) : ''

  function go(to) { moved.current = true; setStep(to) }

  async function save(fields) {
    setSaving(true)
    setError(null)
    const { error: problem } = await supabase.from('profiles').update(fields).eq('id', profile.id)
    setSaving(false)
    if (problem) {
      console.error('Setup did not save:', problem.message)
      setError(problem.code
        ? `That did not save. Tap "Skip this step" to keep going. You can add it later from your dashboard. (Code ${problem.code})`
        : 'That did not save. Check your connection and try again.')
      return
    }
    setProfile(prev => ({ ...prev, ...fields }))
    go(step + 1)
  }

  function next(e) {
    e.preventDefault()
    if (at === 'team') {
      if (!sport) { setError('Tap the sport you coach. Pick Other if you don\'t see it.'); return }
      saveSport(sport) // the home page and Browse start with it too
      save({ main_sport: sport, team_ages: ages.length ? ages : null })
    } else {
      save({ coach_role: role || null, town: town.trim() || null, bio: about.trim() || null })
    }
  }

  function leave(to) { rememberPlace(null); navigate(to) }

  return (
    <div className="page-body cream-page">
      <Helmet><title>Set Up Your Account | Coaches Pay Coaches</title><meta name="robots" content="noindex" /></Helmet>
      <SiteNav active="welcome" />
      <div className="dash-header">
        <h1>{at === 'ready' ? <>You're <em>ready</em></> : <>Welcome{name ? ', ' : ' '}<em>{name || 'coach'}</em></>}</h1>
        <p>{at === 'ready' ? 'Your account is all set.' : sells ? 'Your account is on. Three quick steps and you can start.' : 'Your account is on. Two quick steps and you can start.'}</p>
      </div>

      <div className="dash-body">
        {at !== 'ready' ? (
          <form className="cpc-card post-form" onSubmit={next} noValidate>
            <div className="post-top">
              <span>Step {step + 1} of {steps.length}</span>
              <button type="button" className="link-button" onClick={() => go(step + 1)}>Skip this step</button>
            </div>
            <div className="setup-bar" aria-hidden="true">{steps.map((s, i) => <span key={s} className={i <= step ? 'on' : ''} />)}</div>

            {at === 'team' && (
              <section>
                <h2 ref={heading} tabIndex={-1}>What do you coach?</h2>
                <Pills one label="Your main sport" options={COMMON} value={sport} onChange={setSport} />
                <label className="post-label" htmlFor="setup-sport">A different sport</label>
                <select id="setup-sport" className="form-input" value={COMMON.includes(sport) ? '' : sport} onChange={e => setSport(e.target.value)}>
                  <option value="">Pick one</option>
                  {SPORTS.filter(s => !COMMON.includes(s)).map(s => <option key={s}>{s}</option>)}
                </select>
                <div className="setup-gap" />
                <Pills label="How old are your athletes?" options={AGES} value={ages} onChange={setAges} />
                <p className="post-hint">{sells ? 'We fill this in for you when you post something.' : 'We use this to show you plans that fit your team.'}</p>
              </section>
            )}

            {at === 'page' && (
              <section>
                <h2 ref={heading} tabIndex={-1}>Let coaches meet you</h2>
                <p className="post-hint setup-why">Coaches buy from people they trust. This shows on your page.</p>
                <div className="setup-photo"><AvatarUploader /></div>
                <Pills one label="What's your role?" options={COACH_ROLES} value={role} onChange={setRole} />
                <label className="post-label" htmlFor="setup-town">Your town (optional)</label>
                <input id="setup-town" className="form-input" value={town} maxLength={60} autoComplete="address-level2" placeholder="Like Worcester, MA" onChange={e => setTown(e.target.value)} />
                <label className="post-label" htmlFor="setup-bio">About you</label>
                <textarea id="setup-bio" className="form-input" rows={4} maxLength={BIO_LIMIT} value={about} placeholder="Tap your role above and we'll start this for you." onChange={e => { setWroteBio(true); setBio(e.target.value) }} />
                <p className="post-hint">{wroteBio || !about ? 'One or two sentences is plenty.' : 'We wrote this from your answers. Change anything you like.'}</p>
              </section>
            )}

            {error && <p role="alert" className="form-problem">{error}</p>}
            <div className="post-buttons">
              {step > 0 && <button type="button" className="btn btn-ghost-dark" onClick={() => go(step - 1)}>Back</button>}
              <button className="btn btn-green" disabled={saving}>{saving ? 'Saving...' : 'Next'}</button>
            </div>
          </form>
        ) : (
          <div className="setup-ready">
            {place && (
              <div className="cpc-card setup-back">
                <strong>Want to pick up where you left off?</strong>
                <button type="button" className="btn btn-green" onClick={() => leave(place)}>Go Back to It</button>
              </div>
            )}
            {sells && (
              <section className="cpc-card setup-do">
                <h2 ref={heading} tabIndex={-1}>Post your first resource</h2>
                <p>Use a plan you already have. A PDF works, or take photos of the paper and we'll make the file.</p>
                <ul>
                  <li>It's five short steps, and you can stop and come back.</li>
                  {left > 0 && <li>You'd be one of the first 100 coaches to post, so you get the <strong>Founding Coach</strong> badge.</li>}
                  <li>Make it free, or set a price.</li>
                  <li>If you set a price, we'll help you connect your bank after. That's how you get paid.</li>
                </ul>
                <div className="post-buttons">
                  <button type="button" className="btn btn-green" onClick={() => leave('/seller?new=1')}>Post Something</button>
                  <button type="button" className="btn btn-ghost-dark" onClick={() => leave(coachPath(profile))}>See My Page</button>
                </div>
              </section>
            )}
            {buys && <Plans sport={sport} first={!sells} heading={sells ? null : heading} leave={leave} />}
            <p className="setup-end"><button type="button" className="link-button" onClick={() => leave('/dashboard')}>Go to my dashboard</button></p>
          </div>
        )}
      </div>
    </div>
  )
}

// A few plans for their sport, or the best of everything if there are none yet
function Plans({ sport, first, heading, leave }) {
  const { listings } = useListings()
  const best = useBestSellers()
  const ordered = featuredOrder(listings || [], best || [])
  const mine = ordered.filter(l => l.sport === sport)
  const show = (mine.length ? [...mine, ...ordered.filter(l => l.sport === 'Multi-Sport' && sport !== 'Multi-Sport')] : ordered).slice(0, 4)
  const known = sport && sport !== 'Other'
  const ask = '/requests?' + new URLSearchParams({ new: '1', title: 'A practice plan for my team', ...(known && { sport }) })

  return (
    <section className="setup-plans">
      <h2 ref={heading} tabIndex={-1} className="shelf-title">{first ? (mine.length && known ? `${sport} plans to start with` : 'Plans to start with') : 'Or find a plan for your team'}</h2>
      {listings && known && !mine.length && <p className="muted">No {sport.toLowerCase()} plans yet. Ask for one below, and any coach can answer.</p>}
      {show.length > 0 && <div className="rgrid">{show.map(l => <ResourceCard key={l.id} listing={l} />)}</div>}
      <div className="post-buttons">
        <button type="button" className={first ? 'btn btn-green' : 'btn btn-ghost-dark'} onClick={() => leave(mine.length ? '/marketplace?sport=' + encodeURIComponent(sport) : '/marketplace')}>{mine.length && known ? `See All ${sport}` : 'See Everything'}</button>
        <button type="button" className="btn btn-ghost-dark" onClick={() => leave(ask)}>Ask for a Plan</button>
      </div>
      {first && <p className="setup-sell">Have plans of your own? <Link className="text-link" to="/seller">You can sell them too</Link>.</p>}
    </section>
  )
}
