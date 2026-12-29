const { createClient } = require('@supabase/supabase-js')
const { reply, getAdmin } = require('../lib/http')
const { ADMIN_EMAILS, requestEmail } = require('../lib/email')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
const supabaseAuth = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

// Lets an admin check that failed-order alerts reach their inbox
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  try {
    if (!await getAdmin(event, supabaseAdmin, supabaseAuth)) return reply(403, { error: 'Admins only' })
    await requestEmail('order_alert', { to: ADMIN_EMAILS, test: true })
    return reply(200, { sentTo: ADMIN_EMAILS })
  } catch (err) {
    console.error('test-alert failed:', err.message)
    return reply(500, { error: err.message })
  }
}
