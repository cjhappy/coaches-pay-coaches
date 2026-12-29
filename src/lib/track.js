import { supabase } from './supabase'

// Counts visits and listing activity for the admin Traffic tab. Stores a
// random visit number and nothing that identifies the person. A visit ends
// after 30 minutes without activity. The database ignores repeats, admins,
// and coaches looking at their own listings.
const KEY = 'cpc_visit'
const VISIT_LENGTH = 30 * 60 * 1000
const isBot = navigator.webdriver || /bot|crawl|spider|headless|preview/i.test(navigator.userAgent)

function getSource() {
  const tagged = new URLSearchParams(window.location.search).get('utm_source')
  if (tagged) return tagged.toLowerCase()
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '')
    if (host === window.location.hostname.replace(/^www\./, '') || host.endsWith('stripe.com')) return null
    return host
  } catch {
    return null
  }
}

async function send(event, visitId, listingId, source) {
  try {
    const { error } = await supabase.rpc('track_event', {
      p_visit: visitId, p_event: event, p_listing: listingId || null, p_source: source || null,
    })
    if (error) console.error('Visit tracking failed:', error.message)
  } catch (err) {
    console.error('Visit tracking failed:', err.message)
  }
}

let memoryVisit = null // used when the browser blocks storage

export function touchVisit() {
  if (isBot) return null
  let visit = memoryVisit
  try { visit = JSON.parse(localStorage.getItem(KEY)) || visit } catch { /* storage blocked */ }

  const isNew = !visit?.id || Date.now() - visit.last > VISIT_LENGTH
  visit = { id: isNew ? crypto.randomUUID() : visit.id, last: Date.now() }
  memoryVisit = visit
  try { localStorage.setItem(KEY, JSON.stringify(visit)) } catch { /* storage blocked */ }

  if (isNew) send('visit', visit.id, null, getSource())
  return visit.id
}

export async function track(event, listingId) {
  const visitId = touchVisit()
  if (visitId) await send(event, visitId, listingId)
}
