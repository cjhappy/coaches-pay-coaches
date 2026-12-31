// Browsers send an extra "is this allowed?" request before every database
// request that carries special headers, which doubles the wait. Reading
// public information doesn't need those headers, so they're left off.
//
// Logged-out visitors are always asking as the public, so all their reading
// goes this way. For someone logged in, only the questions below do: the
// answer is the same for everybody. Never add one where it depends on who asks.
import { CATALOG_SELECT, LISTING_SELECT, COACH_SELECT, COACHES_SELECT } from './queries'

const SHARED = new Set([CATALOG_SELECT, LISTING_SELECT, COACH_SELECT, COACHES_SELECT])
const SHARED_PATHS = /\/rest\/v1\/(site_settings|rpc\/(listing_badges|best_selling_listings))$/
function sameForEveryone(address) {
  const url = new URL(address)
  return SHARED.has(url.searchParams.get('select')) || SHARED_PATHS.test(url.pathname)
}
const EARLY_MS = 20000

export function makeQuickFetch(key, realFetch = (...args) => fetch(...args)) {
  return async function quickFetch(input, init = {}) {
    const usual = () => realFetch(input, init)
    if (typeof input !== 'string' || (init.method || 'GET') !== 'GET' || !input.includes('/rest/v1/')) return usual()
    const headers = new Headers(init.headers)
    const loggedOut = headers.get('Authorization') === 'Bearer ' + key
    if (headers.has('Prefer') || headers.has('Range') || !(loggedOut || sameForEveryone(input))) return usual()

    try {
      const early = globalThis.__early?.[input]
      if (early) {
        delete globalThis.__early[input]
        if (Date.now() - early.at < EARLY_MS) {
          const answer = await early.answer.catch(() => null)
          if (answer?.ok) return answer
        }
      }
      const answer = await realFetch(input + (input.includes('?') ? '&' : '?') + 'apikey=' + encodeURIComponent(key), {
        headers: { Accept: headers.get('Accept') || 'application/json' }, signal: init.signal,
      })
      if (answer.ok) return answer
    } catch (err) {
      if (err?.name === 'AbortError') throw err
    }
    return usual()
  }
}
