import { useState, useEffect } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { supabase } from '../lib/supabase'
import { COACH_SELECT } from '../lib/queries'
import { peek, remember } from '../lib/cache'
import SiteNav from '../components/SiteNav'
import ErrorState from '../components/ErrorState'
import CoachProfile from './CoachProfile'

// coachespaycoaches.org/some-coach. An address they used before moves on to
// the one they use now.
export default function HandlePage() {
  const { handle } = useParams()
  const { search } = useLocation()
  const [found, setFound] = useState(() => peek('handle:' + handle) || null) // { asked, coach, first }
  const [failed, setFailed] = useState(false)

  async function load() {
    setFailed(false)
    const now = await supabase.from('profiles').select(COACH_SELECT).eq('handle', handle.toLowerCase()).maybeSingle()
    if (now.data) {
      const next = { asked: handle, coach: now.data, first: now.data }
      remember('handle:' + handle, next)
      setFound(next)
      return
    }
    // Nobody has it now, so maybe someone used to
    const { data, error } = await supabase.rpc('find_coach', { p_handle: handle })
    if (error) setFailed(true)
    else setFound({ asked: handle, coach: data?.[0] || null })
  }
  useEffect(() => { load() }, [handle])

  const coach = found?.asked === handle ? found.coach : undefined
  if (coach?.handle && coach.handle !== handle) return <Navigate to={'/' + coach.handle + search} replace />
  if (coach) return <CoachProfile key={coach.id} coachId={coach.id} first={found.first} />

  return (
    <div className="page-body cream-page">
      {coach === null && <Helmet><title>Page Not Found | Coaches Pay Coaches</title><meta name="robots" content="noindex" /></Helmet>}
      <SiteNav />
      <div style={{ padding: '4rem 5%' }}>
        {failed ? <ErrorState message="We couldn't load this page right now." onRetry={load} />
          : coach === undefined ? <p className="muted">Loading...</p>
          : (
            <>
              <h1 className="shelf-title" style={{ marginBottom: '.75rem' }}>We couldn't find that page</h1>
              <p style={{ color: 'var(--navy)', lineHeight: 1.7 }}>Check the address, or <Link className="text-link" to="/coaches">find a coach</Link> or <Link className="text-link" to="/marketplace">browse resources</Link>.</p>
            </>
          )}
      </div>
    </div>
  )
}
