const { createClient } = require('@supabase/supabase-js')
const { reply } = require('../lib/http')
const { requestEmail } = require('../lib/email')
const { unsubscribeUrl } = require('../lib/unsubscribe')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
const supabaseAuth = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

const HOURS_BETWEEN = 24

// Called by a seller after replacing a listing's file. Past buyers already
// get the new file from their library; this tells them it's there. Everyone
// with an account gets an alert on the site, and an email only if they
// turned those on.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  try {
    const token = (event.headers.authorization || event.headers.Authorization)?.replace('Bearer ', '')
    if (!token) return reply(401, { error: 'Please log in' })
    const { data: auth, error: authError } = await supabaseAuth.auth.getUser(token)
    if (authError || !auth?.user) return reply(401, { error: 'Please log in' })

    const { listingId, note } = JSON.parse(event.body || '{}')
    const cleanNote = String(note || '').trim().slice(0, 200) || null
    const { data: listing, error } = await supabaseAdmin
      .from('listings').select('id, title, file_url, seller_id, profiles(full_name)').eq('id', listingId).maybeSingle()
    if (error) throw error
    if (!listing || listing.seller_id !== auth.user.id) return reply(403, { error: 'This is not your listing' })

    const { data: last, error: lastError } = await supabaseAdmin
      .from('listing_updates').select('file_url, updated_at').eq('listing_id', listing.id).maybeSingle()
    if (lastError) throw lastError
    if (last?.file_url === listing.file_url) return reply(200, { notified: 0 })
    const tooSoon = last && Date.now() - new Date(last.updated_at) < HOURS_BETWEEN * 3600000

    // Only people whose copy is different from the file that's there now
    const { data: orders, error: orderError } = await supabaseAdmin
      .from('purchases').select('buyer_id, listing_file_url').eq('listing_id', listing.id).eq('status', 'completed')
    if (orderError) throw orderError
    const buyers = [...new Set(orders.filter(o => o.buyer_id && o.listing_file_url !== listing.file_url).map(o => o.buyer_id))]

    const { error: saveError } = await supabaseAdmin.from('listing_updates')
      .upsert({ listing_id: listing.id, file_url: listing.file_url, note: cleanNote, updated_at: new Date().toISOString() })
    if (saveError) throw saveError
    if (tooSoon) return reply(200, { notified: 0, tooSoon: true })
    if (!buyers.length) return reply(200, { notified: 0 })

    const { error: alertError } = await supabaseAdmin.from('notifications').insert(buyers.map(id => ({
      user_id: id, type: 'file_update', actor_id: listing.seller_id, actor_name: listing.profiles?.full_name,
      content_id: listing.id, content_title: listing.title,
    })))
    if (alertError) throw alertError

    const { data: optedIn, error: preferenceError } = await supabaseAdmin
      .from('email_preferences').select('user_id').eq('update_emails', true).in('user_id', buyers)
    if (preferenceError) console.error('Could not read email choices:', preferenceError.message)
    if (optedIn?.length) {
      const { data: people } = await supabaseAdmin.from('profiles').select('id, email').in('id', optedIn.map(p => p.user_id))
      const results = await Promise.allSettled((people || []).filter(p => p.email).map(p => requestEmail('file_update', {
        to: p.email,
        listingTitle: listing.title,
        sellerName: listing.profiles?.full_name || 'The coach',
        note: cleanNote,
        unsubscribeUrl: unsubscribeUrl(p.id, 'update_emails'),
      })))
      results.filter(r => r.status === 'rejected').forEach(r => console.error('Update email failed:', r.reason.message))
    }
    return reply(200, { notified: buyers.length })
  } catch (err) {
    console.error('announce-update failed:', err.message)
    return reply(500, { error: 'Could not tell past buyers' })
  }
}
