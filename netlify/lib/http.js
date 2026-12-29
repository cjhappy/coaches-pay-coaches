const { SITE_URL } = require('./email')

const headers = {
  'Access-Control-Allow-Origin': SITE_URL,
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
}
const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) })

// Returns the logged-in admin, or null
async function getAdmin(event, supabaseAdmin, supabaseAuth) {
  const token = (event.headers.authorization || event.headers.Authorization)?.replace('Bearer ', '')
  if (!token) return null
  const { data, error } = await supabaseAuth.auth.getUser(token)
  if (error || !data?.user) return null
  const { data: profile } = await supabaseAdmin.from('profiles').select('is_admin').eq('id', data.user.id).maybeSingle()
  return profile?.is_admin ? data.user : null
}

module.exports = { reply, getAdmin }
