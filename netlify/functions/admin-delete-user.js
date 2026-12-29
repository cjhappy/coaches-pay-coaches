const { createClient } = require('@supabase/supabase-js')
const { reply, getAdmin } = require('../lib/http')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
const supabaseAuth = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

// Deletes an account and its login. Refuses anyone with orders, because
// that could take sales records and buyers' files with it.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  try {
    const admin = await getAdmin(event, supabaseAdmin, supabaseAuth)
    if (!admin) return reply(403, { error: 'Admins only' })

    const { userId } = JSON.parse(event.body || '{}')
    if (!/^[0-9a-f-]{36}$/i.test(userId || '')) return reply(400, { error: 'Unknown user' })
    if (userId === admin.id) return reply(400, { error: "You can't delete your own account here." })

    const { data: target, error } = await supabaseAdmin.from('profiles').select('is_admin').eq('id', userId).maybeSingle()
    if (error) throw error
    if (target?.is_admin) return reply(400, { error: 'Remove their admin access first.' })

    const { count, error: countError } = await supabaseAdmin
      .from('purchases').select('id', { count: 'exact', head: true })
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    if (countError) throw countError
    if (count > 0) return reply(409, { error: `This person has ${count} order${count === 1 ? '' : 's'}, so they can't be deleted. It would remove sales records.` })

    const { error: profileError } = await supabaseAdmin.from('profiles').delete().eq('id', userId)
    if (profileError) throw profileError
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)
    if (authError && authError.status !== 404) throw authError
    return reply(200, { ok: true })
  } catch (err) {
    console.error('admin-delete-user failed:', err.message)
    return reply(500, { error: 'Could not delete this person: ' + err.message })
  }
}
