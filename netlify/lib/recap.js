const { requestEmail } = require('./email')
const { unsubscribeUrl } = require('./unsubscribe')

// Sends one person's recap. Returns false if their week was empty.
async function sendRecap(supabaseAdmin, userId, { evenIfEmpty = false } = {}) {
  const { data: recap, error } = await supabaseAdmin.rpc('weekly_recap', { p_user: userId })
  if (error) throw error
  if (!recap?.email) return false
  const hasNews = recap.sales || recap.views || recap.followers || recap.reviews || recap.comments || recap.unread || recap.new_listings.length
  if (!hasNews && !evenIfEmpty) return false
  await requestEmail('recap', { ...recap, to: recap.email, unsubscribeUrl: unsubscribeUrl(userId, 'weekly_recap') })
  return true
}

module.exports = { sendRecap }
