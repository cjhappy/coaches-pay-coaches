const { createClient } = require('@supabase/supabase-js')
const { reply } = require('../lib/http')
const { toCents, BuyerError, findCode, applyCode } = require('../lib/pricing')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

// Shows a buyer their price with a code. create-checkout checks it again.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  try {
    const { listingId, code } = JSON.parse(event.body || '{}')
    const { data: listing, error } = await supabaseAdmin
      .from('listings').select('id, seller_id, price, team_price').eq('id', listingId).maybeSingle()
    if (error) throw error
    if (!listing) return reply(404, { error: 'This listing is no longer available.' })
    const found = await findCode(supabaseAdmin, listing, code)
    // Checks each price the buyer could pick, so the page never shows one that fails later
    applyCode(toCents(listing.price), found)
    return reply(200, { code: found.code, percentOff: found.percent_off })
  } catch (err) {
    if (err instanceof BuyerError) return reply(400, { error: err.message })
    console.error('check-code failed:', err.message)
    return reply(500, { error: 'Could not check that code. Please try again.' })
  }
}
