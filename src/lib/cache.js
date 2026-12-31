// Remembers public information between visits, so pages show at once and then
// update quietly. Nothing private goes in here: no orders, messages or emails.
const PREFIX = 'cpc_cache2:'
const KEEP_MS = 3 * 86400000
const MAX_CHARS = 600000
const memory = new Map()

export function peek(key) {
  if (memory.has(key)) return memory.get(key)
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key))
    if (saved && Date.now() - saved.at < KEEP_MS) {
      memory.set(key, saved.data)
      return saved.data
    }
  } catch { /* storage blocked or damaged */ }
  return undefined
}

// `keep` also saves it for the next visit
export function remember(key, data, { keep = false } = {}) {
  memory.set(key, data)
  if (!keep) return
  try {
    const text = JSON.stringify({ at: Date.now(), data })
    if (text.length < MAX_CHARS) localStorage.setItem(PREFIX + key, text)
    else localStorage.removeItem(PREFIX + key)
  } catch { /* storage blocked or full */ }
}
