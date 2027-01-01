const { createClient } = require('@supabase/supabase-js')
const { requestEmail } = require('../lib/email')
const { unsubscribeUrl } = require('../lib/unsubscribe')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
const MOST_A_DAY = 20 // orders use the same daily email allowance, so leave them room
const STOP_AFTER_MS = 22000

// Once a day (see netlify.toml). The database picks who is due: only people
// who asked for news, and nobody until an address is saved in Admin, Emails.
exports.handler = async () => {
  const started = Date.now()
  const { data: due, error } = await supabaseAdmin.rpc('due_followups', { p_limit: MOST_A_DAY })
  if (error) { console.error('follow-ups failed:', error.message); return { statusCode: 500 } }
  let sent = 0
  for (const person of due) {
    if (Date.now() - started > STOP_AFTER_MS) break
    // Written down first, so the same person can never get the same email twice
    const key = { user_id: person.user_id, kind: person.kind }
    const { error: taken } = await supabaseAdmin.from('followups_sent').insert(key)
    if (taken) continue
    try {
      await requestEmail(person.kind, { ...person, to: person.email, unsubscribeUrl: unsubscribeUrl(person.user_id, 'news_emails') })
      sent++
    } catch (err) {
      console.error(`Follow-up ${person.kind} failed:`, err.message)
      await supabaseAdmin.from('followups_sent').delete().match(key)
    }
  }
  console.log(`Follow-ups: ${sent} sent, ${due.length} due`)
  return { statusCode: 200 }
}
