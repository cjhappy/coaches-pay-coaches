// Built into the page itself (see vite.config.js), so the database is asked
// for this page's content at the same moment the site's code starts
// downloading, instead of after. If anything here fails or doesn't match,
// the page just asks for itself as usual.
import { CATALOG_SELECT, CATALOG_PAGE, LISTING_SELECT, COACH_SELECT, COACHES_SELECT } from './lib/queries'

const ask = (table, ...params) => {
  const url = new URL(__SUPABASE_URL__ + '/rest/v1/' + table)
  params.forEach(([key, value]) => url.searchParams.append(key, value))
  const key = url.toString()
  url.searchParams.append('apikey', __SUPABASE_KEY__)
  const answer = fetch(url)
  answer.catch(() => {})
  window.__early[key] = { answer, at: Date.now() }
}

// The text size this person picked last time
try { const size = localStorage.getItem('cpc_text'); if (size === 'big' || size === 'biggest') document.documentElement.dataset.text = size } catch { /* storage blocked */ }

window.__early = {}
const path = location.pathname.replace(/\/$/, '')
const id = /^\/(listing|coach)\/([0-9a-f-]{36})$/.exec(path)
const single = /^\/([a-z0-9-]{3,30})$/i.exec(path)

if (id?.[1] === 'listing') ask('listings', ['select', LISTING_SELECT], ['id', 'eq.' + id[2]])
else if (id) ask('profiles', ['select', COACH_SELECT], ['id', 'eq.' + id[2]])
else if (path === '/coaches') ask('profiles', ['select', COACHES_SELECT], ['role', 'in.(seller,both)'], ['order', 'created_at.desc'])
else if (path === '' || path === '/marketplace' || path.startsWith('/resources/')) ask('listings', ['select', CATALOG_SELECT], ['order', 'created_at.desc,id.asc'], ['offset', '0'], ['limit', String(CATALOG_PAGE)])
else if (single && !__OWN_PAGES__.includes(single[1].toLowerCase())) ask('profiles', ['select', COACH_SELECT], ['handle', 'eq.' + single[1].toLowerCase()])
