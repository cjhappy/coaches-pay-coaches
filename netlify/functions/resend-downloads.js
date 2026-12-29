const { createClient } = require('@supabase/supabase-js')
const { reply } = require('../lib/http')
const { requestEmail } = require('../lib/email')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

const WAIT_MINUTES = 15
const LINK_SECONDS = 60 * 60 * 24 * 30

// Emails fresh links for everything bought as a guest with this email. The
// reply is the same whether or not any orders exist, so this can't be used
// to find out who has bought something.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  const done = reply(200, { ok: true })
  try {
    const email = String(JSON.parse(event.body || '{}').email || '').trim().toLowerCase()
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: 'Enter a valid email' })

    const { data: rows, error } = await supabaseAdmin
      .from('purchases')
      .select('id, guest_email, link_sent_at, listing_title, listing_file_url, listings(title, file_url)')
      .eq('status', 'completed')
      .ilike('guest_email', email)
      .order('created_at', { ascending: false })
      .limit(100)
    if (error) throw error

    // Exact match here, because the lookup treats some characters as wildcards
    const orders = rows.filter(o => o.guest_email?.toLowerCase() === email)
    const cutoff = Date.now() - WAIT_MINUTES * 60000
    if (!orders.length || orders.some(o => o.link_sent_at && new Date(o.link_sent_at) > cutoff)) return done

    const files = new Map()
    for (const o of orders) {
      const path = o.listings?.file_url || o.listing_file_url
      if (path && !files.has(path)) files.set(path, o.listings?.title || o.listing_title || 'Your resource')
    }
    const items = []
    for (const [path, title] of files) {
      const { data, error: signError } = await supabaseAdmin.storage.from('listings-files').createSignedUrl(path, LINK_SECONDS)
      if (signError || !data?.signedUrl) console.error(`Could not sign ${path}:`, signError?.message)
      else items.push({ title, url: data.signedUrl })
    }
    if (!items.length) throw new Error('No files could be linked')

    await requestEmail('downloads', { to: email, items })
    const { error: saveError } = await supabaseAdmin
      .from('purchases').update({ link_sent_at: new Date().toISOString() }).in('id', orders.map(o => o.id))
    if (saveError) console.error('Could not save link_sent_at:', saveError.message)
    return done
  } catch (err) {
    console.error('resend-downloads failed:', err.message)
    return reply(500, { error: 'Something went wrong. Please try again.' })
  }
}
