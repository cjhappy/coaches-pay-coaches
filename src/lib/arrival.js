// Someone tapping the button in their "turn on your account" email lands here
// with a note in the address. It's read before the login code cleans it up.
const note = new URLSearchParams(window.location.hash.slice(1))
export const justConfirmed = note.get('type') === 'signup' && !!note.get('access_token')
export const linkFailed = !note.get('access_token') && !!note.get('error_code')

// What they were looking at when they signed up, so setup can bring them back.
// Only works in the same browser, which is fine.
const KEY = 'cpc_after_setup'
export function rememberPlace(path) {
  try { path ? localStorage.setItem(KEY, path) : localStorage.removeItem(KEY) } catch { /* storage is off */ }
}
export function savedPlace() {
  try { const p = localStorage.getItem(KEY); return p && /^\/(listing|bundle|coach|requests|marketplace)\b/.test(p) ? p : null } catch { return null }
}

// Setup is offered once by itself. After that it's a step on the dashboard.
const SEEN = 'cpc_setup_seen'
export const markSetupSeen = id => { try { localStorage.setItem(SEEN, id) } catch { /* storage is off */ } }
export function needsSetup(profile) {
  if (!profile || profile.main_sport) return false
  if (Date.now() - new Date(profile.created_at) > 14 * 86400000) return false
  try { return localStorage.getItem(SEEN) !== profile.id } catch { return false }
}
