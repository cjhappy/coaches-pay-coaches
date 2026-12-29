const SITE_URL = process.env.SITE_URL || 'https://coachespaycoaches.org'

// Who hears about failed orders and disputes
const ADMIN_EMAILS = ['cjhappy@coachespaycoaches.org', 'cgiordano@coachespaycoaches.org']

// Hands an email to the send-email function. Throws if it wasn't sent.
async function requestEmail(type, data) {
  const res = await fetch(`${SITE_URL}/.netlify/functions/send-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-internal-secret': process.env.INTERNAL_FUNCTION_SECRET },
    body: JSON.stringify({ type, data }),
  })
  if (!res.ok) throw new Error(`send-email (${type}) returned ${res.status}: ${await res.text()}`)
  return res.json()
}

module.exports = { SITE_URL, ADMIN_EMAILS, requestEmail }
