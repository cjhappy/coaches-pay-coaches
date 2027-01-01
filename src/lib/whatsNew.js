// Turns everything that happens on the site into one list, newest first, so
// the Feed always has something real in it even on days nobody writes a post.
const TOGETHER = 4 * 86400000
const day = date => new Date(date).toLocaleDateString('en-CA')

export function whatsNew({ posts = [], listings = [], requests = [], coaches = [] }) {
  const items = posts.map(post => ({ kind: 'post', key: 'p' + post.id, at: post.created_at, who: post.author_id, post }))

  // One coach posting ten things over a few days is one entry, not ten
  const latest = new Map()
  for (const l of [...listings].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))) {
    const group = latest.get(l.seller_id)
    if (group && new Date(group.at) - new Date(l.created_at) < TOGETHER) { group.listings.push(l); continue }
    const next = { kind: 'listings', key: 'l' + l.id, at: l.created_at, who: l.seller_id, coach: l.profiles, listings: [l] }
    latest.set(l.seller_id, next)
    items.push(next)
  }
  items.push(...requests.map(r => ({ kind: 'request', key: 'r' + r.id, at: r.created_at, who: r.user_id, request: r })))

  const joined = new Map()
  for (const c of coaches) {
    const key = day(c.created_at)
    joined.has(key) ? joined.get(key).coaches.push(c) : joined.set(key, { kind: 'joined', key: 'j' + key, at: c.created_at, coaches: [c] })
  }
  items.push(...joined.values())
  return items.sort((a, b) => new Date(b.at) - new Date(a.at))
}

// "Today", "Yesterday", "3 days ago", then the date
export function when(date, now = new Date()) {
  const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const then = new Date(date)
  const days = Math.round((midnight(now) - midnight(then)) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return then.toLocaleDateString(undefined, { month: 'long', day: 'numeric', ...(then.getFullYear() !== now.getFullYear() && { year: 'numeric' }) })
}
