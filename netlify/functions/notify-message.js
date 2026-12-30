const { createClient } = require('@supabase/supabase-js')
const { reply } = require('../lib/http')
const { requestEmail } = require('../lib/email')
const { unsubscribeUrl } = require('../lib/unsubscribe')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
const supabaseAuth = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)

const WAIT_MINUTES = 60

// Emails someone about a new message, at most once an hour per conversation
// so a back-and-forth doesn't fill their inbox. Everything is looked up from
// the saved message, so the caller can only trigger mail about a message
// they really just sent.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  try {
    const token = (event.headers.authorization || event.headers.Authorization)?.replace('Bearer ', '')
    const { data: auth, error: authError } = token ? await supabaseAuth.auth.getUser(token) : {}
    if (!token || authError || !auth?.user) return reply(401, { error: 'Not authenticated' })
    const sender = auth.user.id

    const { messageId } = JSON.parse(event.body || '{}')
    const { data: message, error } = await supabaseAdmin
      .from('messages').select('content, sender_id, conversation_id, created_at').eq('id', messageId).maybeSingle()
    if (error) throw error
    if (!message || message.sender_id !== sender || Date.now() - new Date(message.created_at) > 10 * 60000) return reply(403, { error: 'Unknown message' })

    const { data: convo } = await supabaseAdmin
      .from('conversations').select('buyer_id, seller_id, listings(title)').eq('id', message.conversation_id).maybeSingle()
    if (!convo || ![convo.buyer_id, convo.seller_id].includes(sender)) return reply(403, { error: 'Unknown message' })
    const recipientId = convo.buyer_id === sender ? convo.seller_id : convo.buyer_id

    // Off unless they turned it on in Account Settings
    const { data: preferences, error: preferenceError } = await supabaseAdmin
      .from('email_preferences').select('message_emails').eq('user_id', recipientId).maybeSingle()
    if (preferenceError) throw preferenceError
    if (!preferences?.message_emails) return reply(200, { sent: false })

    const key = { conversation_id: message.conversation_id, recipient_id: recipientId }
    const { data: last, error: logError } = await supabaseAdmin.from('message_emails').select('sent_at').match(key).maybeSingle()
    if (logError) throw logError
    if (last && Date.now() - new Date(last.sent_at) < WAIT_MINUTES * 60000) return reply(200, { sent: false })

    const { data: people } = await supabaseAdmin.from('profiles').select('id, full_name, email').in('id', [sender, recipientId])
    const recipient = people?.find(p => p.id === recipientId)
    if (!recipient?.email) return reply(200, { sent: false })

    await requestEmail('message', {
      to: recipient.email,
      senderName: people.find(p => p.id === sender)?.full_name || 'A coach',
      listingTitle: convo.listings?.title,
      preview: message.content.length > 300 ? message.content.slice(0, 300) + '...' : message.content,
      conversationId: message.conversation_id,
      unsubscribeUrl: unsubscribeUrl(recipientId, 'message_emails'),
    })
    const { error: saveError } = await supabaseAdmin.from('message_emails').upsert({ ...key, sent_at: new Date().toISOString() })
    if (saveError) console.error('Could not log message email:', saveError.message)
    return reply(200, { sent: true })
  } catch (err) {
    console.error('notify-message failed:', err.message)
    return reply(500, { error: 'Could not send the email' })
  }
}
