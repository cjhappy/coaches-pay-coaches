import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import Seo from '../components/Seo'
import { feedSeo } from '../lib/seo'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { useListings } from '../lib/listings'
import { whatsNew, when } from '../lib/whatsNew'
import { coachPath } from '../lib/handle'
import { founderOf } from '../lib/founders'
import { authPath } from '../lib/authPath'
import Avatar from '../components/Avatar'
import Cover from '../components/Cover'
import PageTop from '../components/PageTop'
import SiteNav from '../components/SiteNav'
import ErrorState from '../components/ErrorState'
import ReportButton from '../components/ReportButton'

const PAGE = 12
const POST_LIMIT = 1000
const WRITER = 'full_name, avatar_url, handle, verified'
const TABS = [['all', 'Everything'], ['listings', 'New resources'], ['request', 'Requests'], ['post', 'Posts']]
const price = l => l.price === 0 ? 'Free' : '$' + Number(l.price).toFixed(2)

function Item({ coach, id, at, does, children, action }) {
  return (
    <article className="cpc-card feed-item">
      <header>
        <Avatar url={coach?.avatar_url} name={coach?.full_name} size={46} radius={999} />
        <div>
          <h3><Link to={coachPath({ id, handle: coach?.handle })}>{coach?.full_name || 'A coach'}</Link> {does}</h3>
          <time dateTime={at}>{when(at)}</time>
        </div>
        {action}
      </header>
      {children}
    </article>
  )
}

function NewListings({ item }) {
  const { listings, coach, who } = item
  const extra = listings.length - 3
  return (
    <Item coach={coach} id={who} at={item.at} does={listings.length === 1 ? 'posted a new resource' : `posted ${listings.length} new resources`}>
      <ul className="feed-listings">
        {listings.slice(0, 3).map(l => <li key={l.id}><Link to={'/listing/' + l.id}><Cover listing={l} /><span><strong>{l.title}</strong><b>{price(l)}</b></span></Link></li>)}
      </ul>
      {extra > 0 && <Link className="text-link" to={coachPath({ id: who, handle: coach?.handle })}>See {extra} more</Link>}
    </Item>
  )
}

function Request({ item }) {
  const r = item.request
  const answers = r.replies?.[0]?.count || 0
  return (
    <Item coach={r.author} id={r.user_id} at={item.at} does="is looking for">
      <p className="feed-ask">{r.title}</p>
      <p className="feed-small">{r.sport}{answers > 0 && `, ${answers} ${answers === 1 ? 'answer' : 'answers'} so far`}</p>
      <Link className="btn btn-green" to={'/requests/' + r.id}>{answers ? 'See Answers' : 'I Can Help'}</Link>
    </Item>
  )
}

function Joined({ item }) {
  const names = item.coaches
  return (
    <article className="cpc-card feed-item">
      <header>
        <div>
          <h3>{names.length === 1 ? 'A new coach joined' : `${names.length} new coaches joined`}</h3>
          <time dateTime={item.at}>{when(item.at)}</time>
        </div>
      </header>
      <ul className="feed-people">{names.slice(0, 6).map(c => <li key={c.id}><Link to={coachPath(c)}><Avatar url={c.avatar_url} name={c.full_name} size={38} radius={999} />{c.full_name}</Link></li>)}</ul>
    </article>
  )
}

function Post({ item, onDelete }) {
  const { user } = useAuth()
  const { post } = item
  const [liked, setLiked] = useState(post.liked)
  const [likes, setLikes] = useState(post.likes)
  const [busy, setBusy] = useState(false)
  const mine = user?.id === post.author_id

  async function like() {
    setBusy(true)
    const { error } = liked
      ? await supabase.from('likes').delete().eq('user_id', user.id).eq('post_id', post.id)
      : await supabase.from('likes').insert({ user_id: user.id, post_id: post.id })
    setBusy(false)
    if (error && error.code !== '23505') return // 23505: already liked in another tab
    setLiked(!liked)
    setLikes(n => Math.max(0, n + (liked ? -1 : 1)))
  }
  const heart = <svg width="20" height="20" viewBox="0 0 24 24" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.7-9.2-9C1.500 7.500 4 4.500 7 4.500c2 0 3.800 1.100 5 3 1.200-1.900 3-3 5-3 3 0 5.500 3 4.200 6.500C19.500 15.300 12 20 12 20z" /></svg>
  const count = likes > 0 && <span>{likes}<span className="sr-only"> {likes === 1 ? 'like' : 'likes'}</span></span>

  return (
    <Item coach={post.profiles} id={post.author_id} at={item.at} does=""
      action={mine ? <button type="button" className="link-button danger" onClick={() => onDelete(post.id)}>Delete</button>
        : <ReportButton contentType="post" contentId={post.id} reportedUserId={post.author_id} contentSnapshot={post.content} />}>
      <p className="feed-text">{post.content}</p>
      {post.image_url && <img className="feed-image" src={post.image_url} alt="" loading="lazy" decoding="async" />}
      {user ? <button type="button" className="feed-like" aria-pressed={liked} onClick={like} disabled={busy}>{heart}Like{count}</button>
        : <Link className="feed-like" to={authPath({ next: '/feed' })}>{heart}Like{count}</Link>}
    </Item>
  )
}

function Composer({ onPost }) {
  const { user, profile } = useAuth()
  const [text, setText] = useState('')
  const [posting, setPosting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [empty, setEmpty] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!text.trim()) { setEmpty(true); return }
    setPosting(true)
    setFailed(false)
    const { data, error } = await supabase.from('posts').insert({ author_id: user.id, content: text.trim() }).select(`*, profiles(${WRITER})`).single()
    setPosting(false)
    if (error) { setFailed(true); return } // what they wrote stays put
    setText('')
    onPost({ ...data, likes: 0, liked: false })
  }

  return (
    <form className="cpc-card feed-write" onSubmit={submit}>
      <label htmlFor="feed-post"><Avatar url={profile?.avatar_url} name={profile?.full_name} size={42} radius={999} />What worked at practice this week?</label>
      <textarea id="feed-post" className="form-input" rows={3} maxLength={POST_LIMIT} value={text} onChange={e => { setText(e.target.value); setEmpty(false) }} aria-describedby={failed || empty ? 'feed-problem' : undefined} placeholder="Share a tip, a drill or a question" />
      {(failed || empty) && <p id="feed-problem" role="alert" className="form-problem">{empty ? 'Write something first.' : "That didn't post. Nothing you wrote is lost. Please try again."}</p>}
      <div>
        {text.length > POST_LIMIT - 100 && <span>{POST_LIMIT - text.length} letters left</span>}
        <button className="btn btn-green" disabled={posting}>{posting ? 'Posting...' : 'Post'}</button>
      </div>
    </form>
  )
}

export default function Feed() {
  const { user } = useAuth()
  const { listings } = useListings()
  const [posts, setPosts] = useState(null)
  const [requests, setRequests] = useState([])
  const [coaches, setCoaches] = useState([])
  const [following, setFollowing] = useState(null) // ids, once asked for
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState('all')
  const [onlyMine, setOnlyMine] = useState(false)
  const [visible, setVisible] = useState(PAGE)

  useEffect(() => { load() }, [user?.id])
  useEffect(() => { setVisible(PAGE) }, [tab, onlyMine])

  async function load() {
    setFailed(false)
    const [p, r, c, f] = await Promise.all([
      supabase.from('posts').select(`*, profiles(${WRITER}), likes(user_id)`).order('created_at', { ascending: false }).limit(50),
      supabase.from('resource_requests').select('id, user_id, title, sport, created_at, author:profiles!resource_requests_user_id_fkey(full_name, avatar_url, handle), replies:request_replies(count)').eq('status', 'open').order('created_at', { ascending: false }).limit(30),
      supabase.from('profiles').select('id, full_name, avatar_url, handle, created_at').in('role', ['seller', 'both']).order('created_at', { ascending: false }).limit(30),
      user ? supabase.from('followers').select('following_id').eq('follower_id', user.id) : { data: [] },
    ])
    // Posts are the only part that has to work. The rest just adds to it.
    if (p.error) { console.error('Could not load posts:', p.error.message); setFailed(true); return }
    for (const other of [r, c, f]) if (other.error) console.error('Part of the feed did not load:', other.error.message)
    setPosts(p.data.map(({ likes, ...post }) => ({ ...post, likes: likes.length, liked: likes.some(l => l.user_id === user?.id) })))
    setRequests(r.data || [])
    setCoaches((c.data || []).filter(coach => !founderOf(coach, [])))
    setFollowing((f.data || []).map(row => row.following_id))
  }

  async function remove(id) {
    if (!confirm('Delete this post?')) return
    const { error } = await supabase.from('posts').delete().eq('id', id)
    if (error) alert("That didn't delete. Please try again.")
    else setPosts(before => before.filter(p => p.id !== id))
  }

  const items = useMemo(() => posts && whatsNew({ posts, listings: listings || [], requests, coaches }), [posts, listings, requests, coaches])
  const shown = (items || []).filter(i => (tab === 'all' || i.kind === tab) && (!onlyMine || i.who === user?.id || following?.includes(i.who)))
  const pieces = { post: Post, listings: NewListings, request: Request, joined: Joined }

  return (
    <div className="page-body cream-page">
      <Seo page={feedSeo()} />
      <SiteNav active="feed" />
      <PageTop title={<>Coaches' <em className="mark-swipe">feed</em></>} text="What's new: resources, questions and tips from coaches." />

      <div className="feed-body">
        <div className="browse-filters">
          <div className="page-pills" role="group" aria-label="Show">
            {TABS.map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
            {user && <button type="button" aria-pressed={onlyMine} onClick={() => setOnlyMine(!onlyMine)}>Coaches I follow</button>}
          </div>
        </div>

        {user ? <Composer onPost={post => { setPosts(before => [post, ...(before || [])]); setOnlyMine(false); setTab(t => t === 'post' ? t : 'all') }} />
          : <div className="ask-strip feed-join"><div><strong>Got a tip that works?</strong><span>Join free and share it with other coaches.</span></div><Link className="btn btn-green" to={authPath({ signup: true, next: '/feed' })}>Join Free</Link></div>}

        <h2 className="sr-only">Latest</h2>
        {failed ? <ErrorState message="We couldn't load the feed right now." onRetry={load} />
          : !items ? <p className="muted" role="status">Loading...</p>
          : shown.length === 0 ? (
            <div className="cpc-card feed-empty">
              <p>{onlyMine ? "Nothing from coaches you follow yet." : tab === 'request' ? 'Nobody is asking for anything right now.' : 'Nothing here yet.'}</p>
              <Link className="btn btn-green" to={onlyMine ? '/coaches' : tab === 'request' ? '/requests' : '/marketplace'}>{onlyMine ? 'Find Coaches' : tab === 'request' ? 'Ask for Something' : 'Browse Resources'}</Link>
            </div>
          ) : (
            <>
              {shown.slice(0, visible).map(item => { const Piece = pieces[item.kind]; return <Piece key={item.key} item={item} onDelete={remove} /> })}
              {shown.length > visible && <button type="button" className="btn btn-ghost-dark feed-more" onClick={() => setVisible(v => v + PAGE)}>Show More</button>}
            </>
          )}
      </div>
    </div>
  )
}
