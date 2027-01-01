import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Seo from '../components/Seo'
import { requestsSeo } from '../lib/seo'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { SPORTS, CATEGORIES } from '../lib/catalog'
import { getSport } from '../lib/visitor'
import PageTop from '../components/PageTop'
import SiteNav from '../components/SiteNav'
import Avatar from '../components/Avatar'
import ReportButton from '../components/ReportButton'
import { coachPath } from '../lib/handle'
import ErrorState from '../components/ErrorState'
import { authPath } from '../lib/authPath'

const FIELDS = `id, user_id, title, details, sport, category, status, created_at,
  author:profiles!resource_requests_user_id_fkey(full_name, avatar_url, handle),
  replies:request_replies(id, user_id, message, created_at,
    author:profiles!request_replies_user_id_fkey(full_name, avatar_url, handle),
    listing:listings(id, title, price))`

const postedOn = date => new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const priceOf = l => l.price === 0 ? 'Free' : '$' + Number(l.price).toFixed(2)
// Our own database rules write readable messages; anything else gets a plain one
const readable = error => error?.code === 'P0001' ? error.message : 'That did not save. Please try again.'

function RequestForm({ initial, onDone, onCancel }) {
  const { user } = useAuth()
  const [form, setForm] = useState({ title: initial.title, details: '', sport: initial.sport, category: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const { error } = await supabase.from('resource_requests').insert({
      user_id: user.id, title: form.title.trim(), details: form.details.trim() || null, sport: form.sport, category: form.category || null,
    })
    setSaving(false)
    if (error) setError(readable(error))
    else onDone()
  }

  return (
    <form className="cpc-card request-form" onSubmit={handleSubmit}>
      <h2 className="shelf-title">What are you looking for?</h2>
      <div>
        <label className="form-label" htmlFor="req-title">Request</label>
        <input id="req-title" className="form-input" value={form.title} onChange={set('title')} minLength={5} maxLength={100} required autoFocus placeholder="Zone offense plan for a 10U team" />
      </div>
      <div className="form-pair">
        <div>
          <label className="form-label" htmlFor="req-sport">Sport</label>
          <select id="req-sport" className="form-input" value={form.sport} onChange={set('sport')} required>
            <option value="">Select a sport</option>
            {SPORTS.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label" htmlFor="req-category">Type (optional)</label>
          <select id="req-category" className="form-input" value={form.category} onChange={set('category')}>
            <option value="">Any type</option>
            {CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="form-label" htmlFor="req-details">Details (optional)</label>
        <textarea id="req-details" className="form-input" rows={3} maxLength={600} value={form.details} onChange={set('details')} placeholder="Age group, skill level, how many practices a week" style={{ resize: 'vertical' }} />
      </div>
      {error && <p role="alert" className="auth-error">{error}</p>}
      <div style={{ display: 'flex', gap: '10px' }}>
        <button className="btn btn-green" disabled={saving}>{saving ? 'Posting...' : 'Post Request'}</button>
        <button type="button" className="btn btn-ghost-dark" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function ReplyForm({ requestId, myListings, onDone }) {
  const { user } = useAuth()
  const [message, setMessage] = useState('')
  const [listingId, setListingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const { error } = await supabase.from('request_replies').insert({
      request_id: requestId, user_id: user.id, message: message.trim(), listing_id: listingId || null,
    })
    setSaving(false)
    if (error) { setError(readable(error)); return }
    setMessage('')
    setListingId('')
    onDone()
  }

  return (
    <form className="reply-form" onSubmit={handleSubmit}>
      <label className="form-label" htmlFor={'reply-' + requestId}>Your reply</label>
      <textarea id={'reply-' + requestId} className="form-input" rows={2} maxLength={600} required value={message} onChange={e => setMessage(e.target.value)} placeholder="Point them to something that fits, or say you can make it" style={{ resize: 'vertical' }} />
      <div className="reply-actions">
        {myListings.length > 0 && (
          <select className="form-input" aria-label="Attach one of your listings" value={listingId} onChange={e => setListingId(e.target.value)}>
            <option value="">Attach one of your listings</option>
            {myListings.map(l => <option key={l.id} value={l.id}>{l.title} ({priceOf(l)})</option>)}
          </select>
        )}
        <button className="btn btn-green" disabled={saving || !message.trim()}>{saving ? 'Posting...' : 'Reply'}</button>
      </div>
      {error && <p role="alert" className="auth-error" style={{ marginTop: '10px' }}>{error}</p>}
    </form>
  )
}

function RequestCard({ request: r, startOpen, myListings, onChange }) {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(startOpen)
  const [error, setError] = useState(null)
  const isMine = user?.id === r.user_id
  const canDelete = isMine || profile?.is_admin
  const replies = [...r.replies].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

  async function run(action) {
    setError(null)
    const { error } = await action
    if (error) setError(readable(error))
    else onChange()
  }

  return (
    <article className="cpc-card request-card">
      <div className="request-top">
        <Avatar url={r.author?.avatar_url} name={r.author?.full_name} size={40} radius={10} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2><Link to={'/requests/' + r.id}>{r.title}</Link></h2>
          <p className="muted request-meta">{r.author?.full_name || 'A coach'}, {postedOn(r.created_at)}</p>
        </div>
        {r.status === 'found' && <span className="listing-badge new">Found</span>}
      </div>
      {r.details && <p className="request-details">{r.details}</p>}
      <div className="request-foot">
        <span className="tag">{r.sport}</span>
        {r.category && <span className="tag">{r.category}</span>}
        <button type="button" className={'btn ' + (open ? 'btn-ghost-dark' : 'btn-green')} aria-expanded={open} onClick={() => setOpen(v => !v)}>
          {open ? 'Close' : replies.length ? `See ${replies.length} ${replies.length === 1 ? 'Answer' : 'Answers'}` : isMine ? 'No Answers Yet' : 'I Can Help'}
        </button>
        <span style={{ flex: 1 }} />
        {isMine && <button type="button" className="link-button" onClick={() => run(supabase.from('resource_requests').update({ status: r.status === 'open' ? 'found' : 'open' }).eq('id', r.id))}>{r.status === 'open' ? 'Mark as found' : 'Reopen'}</button>}
        {canDelete && <button type="button" className="link-button danger" onClick={() => confirm('Delete this request and its replies?') && run(supabase.from('resource_requests').delete().eq('id', r.id))}>Delete</button>}
        {!isMine && <ReportButton contentType="request" contentId={r.id} reportedUserId={r.user_id} contentSnapshot={r.title + ' ' + (r.details || '')} />}
      </div>
      {error && <p role="alert" className="auth-error" style={{ marginTop: '10px' }}>{error}</p>}

      {open && (
        <div className="request-replies">
          {replies.map(p => (
            <div key={p.id} className="request-reply">
              <Avatar url={p.author?.avatar_url} name={p.author?.full_name} size={30} radius={8} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="request-meta"><Link className="text-link" to={coachPath({ id: p.user_id, handle: p.author?.handle })}>{p.author?.full_name || 'A coach'}</Link> <span className="muted">{postedOn(p.created_at)}</span></p>
                <p className="request-details">{p.message}</p>
                {p.listing && (
                  <Link className="reply-listing" to={'/listing/' + p.listing.id}><span>{p.listing.title}</span><strong>{priceOf(p.listing)}</strong></Link>
                )}
              </div>
              {(user?.id === p.user_id || profile?.is_admin)
                ? <button type="button" className="link-button danger" onClick={() => confirm('Delete this reply?') && run(supabase.from('request_replies').delete().eq('id', p.id))}>Delete</button>
                : <ReportButton contentType="reply" contentId={p.id} reportedUserId={p.user_id} contentSnapshot={p.message} />}
            </div>
          ))}
          {user ? <ReplyForm requestId={r.id} myListings={myListings} onDone={onChange} />
            : <button type="button" className="btn btn-ghost-dark" onClick={() => navigate(authPath())}>Log In to Reply</button>}
        </div>
      )}
    </article>
  )
}

// Ideas to tap, so nobody has to face a blank form. These are examples and say
// so; they never pose as requests from real coaches.
const IDEAS = [
  ['My first practice with 7-year-olds', 'Basketball'],
  ['My first football practice plan', 'Football'],
  ['Easy drills for a 10U team', 'Basketball'],
  ['Fun warm-up for beginners', 'Multi-Sport'],
]
function Starters({ first, onPick }) {
  return (
    <section className="starters">
      {first && (
        <>
          <h2>How it works</h2>
          <ol>
            <li><strong>Say what you need.</strong> One sentence is enough.</li>
            <li><strong>Coaches answer.</strong> They can point you to something or offer to make it.</li>
            <li><strong>Use it at practice.</strong></li>
          </ol>
        </>
      )}
      <h2>{first ? 'Be the first to ask' : 'Need something too?'}</h2>
      <p>Tap an example to start. You can change the words.</p>
      <div className="idea-row">{IDEAS.map(([title, sport]) => <button key={title} type="button" onClick={() => onPick(title, sport)}>{title}</button>)}</div>
    </section>
  )
}

export default function Requests() {
  const { id } = useParams()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [requests, setRequests] = useState(null)
  const [failed, setFailed] = useState(false)
  const [myListings, setMyListings] = useState([])
  const [sport, setSport] = useState('All')
  const [showFound, setShowFound] = useState(false)
  const [posted, setPosted] = useState(false)
  const wantsForm = params.get('new') === '1'
  const canSell = profile?.role === 'seller' || profile?.role === 'both'

  async function load() {
    setFailed(false)
    let query = supabase.from('resource_requests').select(FIELDS)
    query = id ? query.eq('id', id) : query.order('created_at', { ascending: false }).limit(200)
    const { data, error } = await query
    if (error) setFailed(true)
    else setRequests(data)
  }
  useEffect(() => { setRequests(null); load() }, [id])

  // Only listings a buyer could open and get right now
  useEffect(() => {
    if (!user || !canSell) return
    supabase.from('listings').select('id, title, price').eq('seller_id', user.id).order('created_at', { ascending: false })
      .then(({ data }) => setMyListings((data || []).filter(l => l.price === 0 || profile?.stripe_charges_enabled)))
  }, [user?.id, canSell, profile?.stripe_charges_enabled])

  function startForm(title = '', sport = '') {
    const next = new URLSearchParams({ new: '1', ...(title && { title }), ...(sport && { sport }) })
    setPosted(false)
    if (!user) navigate(authPath({ next: '/requests?' + next }))
    else { setParams(next); window.scrollTo({ top: 0 }) }
  }

  const sports = [...new Set((requests || []).map(r => r.sport))]
  const shown = (requests || []).filter(r => id || ((showFound || r.status === 'open') && (sport === 'All' || r.sport === sport)))
  const foundCount = (requests || []).filter(r => r.status === 'found').length

  return (
    <div className="page-body cream-page">
      <Seo page={requestsSeo(id ? requests?.[0] : null)} />
      <SiteNav active="requests" />

      <PageTop title={id ? <>A coach <em className="mark-swipe">needs help</em></> : <>Coach <em className="mark-swipe">requests</em></>} text={id ? 'Know something that fits? Reply below.' : 'New to coaching? Say what your team needs. Any coach can answer, and it\'s free.'}>
        {!id && !(wantsForm && user) && <button type="button" className="btn btn-green" onClick={() => startForm()}>Ask for Something</button>}
      </PageTop>

      <div className="dash-body request-page">
        {id && <Link className="text-link" to="/requests">All requests</Link>}
        {wantsForm && user && (
          <RequestForm
            key={params.toString()}
            initial={{ title: (params.get('title') || '').slice(0, 100), sport: SPORTS.includes(params.get('sport')) ? params.get('sport') : getSport() || '' }}
            onDone={() => { setPosted(true); setSport('All'); id ? navigate('/requests') : setParams({}); load() }}
            onCancel={() => setParams({})}
          />
        )}
        {wantsForm && !user && (
          <p className="request-note"><Link className="text-link" to={authPath()}>Log in or sign up</Link> to post a request. It's free.</p>
        )}

        {posted && <p role="status" className="request-posted"><strong>Your request is up.</strong> When a coach answers, it shows up under the bell.</p>}

        {!id && (sports.length > 1 || foundCount > 0) && (
          <div className="pill-row">
            {sports.length > 1 && ['All', ...sports].map(s => <button key={s} type="button" className="sport-choice" aria-pressed={sport === s} onClick={() => setSport(s)}>{s === 'All' ? 'All sports' : s}</button>)}
            {foundCount > 0 && (
              <label className="found-toggle"><input type="checkbox" checked={showFound} onChange={e => setShowFound(e.target.checked)} /> Show found requests</label>
            )}
          </div>
        )}

        {failed ? <ErrorState message="We couldn't load requests right now." onRetry={load} />
          : !requests ? <p className="muted">Loading...</p>
          : shown.length === 0 ? (
            id ? <p className="request-note">This request was removed.</p>
              : requests.length ? <p className="request-note">No open requests here right now.</p>
              : null
          ) : shown.map(r => <RequestCard key={r.id} request={r} startOpen={!!id} myListings={myListings} onChange={load} />)}

        {!id && requests && !failed && !(wantsForm && user) && <Starters first={!requests.length} onPick={startForm} />}
      </div>
    </div>
  )
}
