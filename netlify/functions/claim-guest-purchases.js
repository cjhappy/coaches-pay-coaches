const { createClient } = require('@supabase/supabase-js')

const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

// Used only to verify the caller's identity from their access token.
const supabaseAuth = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
)

const ALLOWED_ORIGIN = process.env.SITE_URL || 'https://coachespaycoaches.org'

// Links past guest purchases to the logged-in account with the same email.
//
// The account and email come only from the verified login token, never from
// the request body. Otherwise anyone could move another buyer's guest
// purchases into their own library just by knowing that buyer's email.
exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json'
  }

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' }

  const unauthorized = { statusCode: 401, headers, body: JSON.stringify({ error: 'Not authenticated' }) }

  try {
    const authHeader = event.headers.authorization || event.headers.Authorization
    const token = authHeader?.replace('Bearer ', '')
    if (!token) return unauthorized

    const { data: { user } = {}, error: authError } = await supabaseAuth.auth.getUser(token)
    if (authError || !user?.email || !user.email_confirmed_at) return unauthorized

    // Case-insensitive lookup, then an exact comparison here, so characters
    // the lookup treats as wildcards can never match someone else's email.
    const email = user.email.toLowerCase()
    const { data: candidates, error: lookupError } = await supabaseAdmin
      .from('purchases')
      .select('id, guest_email')
      .is('buyer_id', null)
      .ilike('guest_email', email)
    if (lookupError) throw lookupError

    const ids = (candidates || [])
      .filter(p => p.guest_email?.toLowerCase() === email)
      .map(p => p.id)
    if (ids.length === 0) return { statusCode: 200, headers, body: JSON.stringify({ claimed: 0 }) }

    const { data, error } = await supabaseAdmin
      .from('purchases')
      .update({ buyer_id: user.id })
      .in('id', ids)
      .is('buyer_id', null)
      .select('id')
    if (error) throw error

    return { statusCode: 200, headers, body: JSON.stringify({ claimed: (data || []).length }) }
  } catch (err) {
    console.error('Guest purchase claim failed:', err.message)
    return { statusCode: 500, headers, body: JSON.stringify({ error: 'Could not link guest purchases' }) }
  }
}
