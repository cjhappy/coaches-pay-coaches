// What this browser remembers for returning visitors: listings opened, when
// they were last here, and the sport they coach. It never leaves the device.
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked */ }
}

export const getRecent = () => read('cpc_recent', [])
export const addRecent = id => write('cpc_recent', [id, ...getRecent().filter(x => x !== id)].slice(0, 8))

export const getSport = () => read('cpc_sport', null)
export const saveSport = sport => write('cpc_sport', sport)

// A visit ends after 30 minutes away, so "last visit" isn't the last click
export function noteVisit() {
  const now = Date.now()
  const seen = read('cpc_seen', null)
  const isNewVisit = !seen || now - seen.current > 30 * 60 * 1000
  write('cpc_seen', { previous: isNewVisit ? seen?.current ?? null : seen.previous, current: now })
}
export const getLastVisit = () => read('cpc_seen', null)?.previous ?? null
