const { createClient } = require('@supabase/supabase-js')
const { reply } = require('../lib/http')
const { requestEmail } = require('../lib/email')
const { confirmUrl } = require('../lib/unsubscribe')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

// Someone without an account wants news. They only join once they tap the
// button in the email this sends. The answer is the same whether or not the
// address is already on the list, so nobody can use this to look people up.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Not allowed' })
  try {
    const { email, source, isGroup, website } = JSON.parse(event.body || '{}')
    if (website) return reply(200, { ok: true }) // a box people can't see, so only a bot fills it in
    const { data, error } = await supabaseAdmin.rpc('join_list', { p_email: String(email || ''), p_source: String(source || ''), p_group: !!isGroup })
    if (error) throw error
    if (data.problem === 'email') return reply(400, { error: "That email doesn't look right. Check it and try again." })
    if (data.problem === 'busy') return reply(429, { error: 'A lot of coaches are joining right now. Please try again tomorrow.' })
    if (data.send) await requestEmail('list_confirm', { to: data.email, confirmUrl: confirmUrl(data.id) })
    return reply(200, { ok: true })
  } catch (err) {
    console.error('join-list failed:', err.message)
    return reply(500, { error: 'That did not work. Please try again.' })
  }
}
