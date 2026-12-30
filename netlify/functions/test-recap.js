const { createClient } = require('@supabase/supabase-js')
const { reply, getAdmin } = require('../lib/http')
const { sendRecap } = require('../lib/recap')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
const supabaseAuth = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

// Sends an admin their own recap right now, even if their week was empty
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  try {
    const admin = await getAdmin(event, supabaseAdmin, supabaseAuth)
    if (!admin) return reply(403, { error: 'Admins only' })
    await sendRecap(supabaseAdmin, admin.id, { evenIfEmpty: true })
    return reply(200, { ok: true })
  } catch (err) {
    console.error('test-recap failed:', err.message)
    return reply(500, { error: 'Could not send the recap' })
  }
}
