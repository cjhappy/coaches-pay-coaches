const { createClient } = require('@supabase/supabase-js')
const { sendRecap } = require('../lib/recap')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

const BATCH = 40
const STOP_AFTER_MS = 22000

// Runs a few times on Monday mornings (see netlify.toml). Each run picks up
// whoever hasn't had this week's recap, so a slow or failed run catches up.
exports.handler = async () => {
  const started = Date.now()
  const cutoff = new Date(started - 5 * 86400000).toISOString()
  const { data: people, error } = await supabaseAdmin
    .from('email_preferences').select('user_id, last_recap_at')
    .eq('weekly_recap', true)
    .or(`last_recap_at.is.null,last_recap_at.lt.${cutoff}`)
    .limit(BATCH)
  if (error) { console.error('weekly-recap failed:', error.message); return { statusCode: 500 } }

  let sent = 0
  for (const person of people) {
    if (Date.now() - started > STOP_AFTER_MS) break
    // Claimed first, so two runs can never send the same recap
    const claim = supabaseAdmin.from('email_preferences').update({ last_recap_at: new Date().toISOString() }).eq('user_id', person.user_id)
    const { data: claimed, error: claimError } = await (person.last_recap_at ? claim.eq('last_recap_at', person.last_recap_at) : claim.is('last_recap_at', null)).select('user_id')
    if (claimError || !claimed?.length) continue
    try {
      if (await sendRecap(supabaseAdmin, person.user_id)) sent++
    } catch (err) {
      console.error(`Recap for ${person.user_id} failed:`, err.message)
      await supabaseAdmin.from('email_preferences').update({ last_recap_at: person.last_recap_at }).eq('user_id', person.user_id)
    }
  }
  console.log(`Weekly recap: ${sent} sent, ${people.length} due`)
  return { statusCode: 200 }
}
