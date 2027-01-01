const { Resend } = require('resend')
const { ADMIN_EMAILS } = require('../lib/email')
const { EMAILS } = require('../lib/emails')

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = 'Coaches Pay Coaches <noreply@coachespaycoaches.org>'

// Builds one of our emails and sends it. Resend doesn't throw when it refuses
// an email, it resolves with { error }, so turn that into a real error.
async function send(type, to, data, extra = {}) {
  const { subject, html, text, help, stop } = EMAILS[type](data)
  const { error } = await resend.emails.send({
    from: FROM,
    to,
    subject: subject.replace(/\s+/g, ' ').trim(),
    html,
    text,
    ...(help && { replyTo: ADMIN_EMAILS }),
    ...(stop && { headers: { 'List-Unsubscribe': `<${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
    ...extra,
  })
  if (error) throw new Error(`Resend refused email: ${error.message || error.name}`)
}

const GUIDE = { path: 'https://coachespaycoaches.org/onboarding-guide.pdf', filename: 'Coaches Pay Coaches Getting Started.pdf' }

// This function is only ever called server-to-server by our own functions,
// never from the browser. INTERNAL_FUNCTION_SECRET is known only to them, so
// a stranger can't use this to send email from our domain.
exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' }

  try {
    const internalSecret = event.headers['x-internal-secret']
    if (!internalSecret || internalSecret !== process.env.INTERNAL_FUNCTION_SECRET) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Unauthorized' }) }
    }

    const { type, data } = JSON.parse(event.body)

    if (type === 'sale') {
      // The two emails are independent, so one bad address never stops the other
      const results = { seller: 'skipped', buyer: 'skipped' }
      // The seller is skipped when the webhook is only retrying the buyer
      for (const [who, kind, to] of [['seller', 'sale', data.sellerEmail], ['buyer', 'purchase', data.buyerEmail]]) {
        if (who === 'seller' && data.buyerOnly) continue
        try {
          await send(kind, to, data)
          results[who] = 'sent'
        } catch (err) {
          results[who] = 'failed'
          console.error(`send-email (sale, ${who}) failed:`, err.message)
        }
      }
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, results }) }
    }

    if (!Object.hasOwn(EMAILS, type)) throw new Error(`Unknown email type: ${type}`)
    await send(type, data.to || data.sellerEmail, data, type === 'welcome' ? { attachments: [GUIDE] } : {})
    return { statusCode: 200, headers, body: JSON.stringify({ success: true }) }
  } catch (err) {
    console.error('send-email failed:', err.message)
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) }
  }
}
