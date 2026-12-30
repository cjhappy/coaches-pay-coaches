const { createClient } = require('@supabase/supabase-js')
const { reply } = require('../lib/http')
const { requestEmail } = require('../lib/email')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
const supabaseAuth = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

// Lets a buyer start selling as well. The database doesn't let people edit
// their own role, so it happens here. The account comes only from the login
// token, and the only change possible is buyer to buyer and seller.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Not allowed' })
  try {
    const token = (event.headers.authorization || event.headers.Authorization)?.replace('Bearer ', '')
    const { data: auth, error: authError } = token ? await supabaseAuth.auth.getUser(token) : {}
    if (!token || authError || !auth?.user) return reply(401, { error: 'Please log in again.' })
    const id = auth.user.id

    const { data: changed, error } = await supabaseAdmin
      .from('profiles').update({ role: 'both' }).eq('id', id).eq('role', 'buyer').select('full_name, email')
    if (error) throw error
    if (!changed.length) {
      const { data: profile, error: readError } = await supabaseAdmin.from('profiles').select('role').eq('id', id).single()
      if (readError) throw readError
      return reply(200, { role: profile.role })
    }

    // Same welcome email new sellers get, once per account. A failed email
    // never stops someone from selling.
    try {
      const { data: claimed } = await supabaseAdmin
        .from('profiles').update({ welcome_email_sent_at: new Date().toISOString() })
        .eq('id', id).is('welcome_email_sent_at', null).select('id')
      if (claimed?.length) await requestEmail('welcome', { sellerEmail: changed[0].email, sellerName: changed[0].full_name })
    } catch (err) {
      console.error('Seller welcome email failed:', err.message)
    }
    return reply(200, { role: 'both' })
  } catch (err) {
    console.error('become-seller failed:', err.message)
    return reply(500, { error: 'That did not work. Please try again.' })
  }
}
