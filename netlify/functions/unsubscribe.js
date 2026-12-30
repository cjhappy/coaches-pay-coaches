const { createClient } = require('@supabase/supabase-js')
const { KINDS, isValid } = require('../lib/unsubscribe')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

const page = (statusCode, title, body) => ({
  statusCode,
  headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  body: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;padding:48px 20px;background:#D2D1C4;color:#0D3247;font-family:Arial,sans-serif;">
<div style="max-width:440px;margin:0 auto;background:#fff;border:2px solid #0D3247;border-radius:12px;padding:32px;">
<img src="/cpc-logo-wide.svg" alt="Coaches Pay Coaches" width="220"><h1 style="font-size:22px;margin:24px 0 12px;">${title}</h1>${body}</div></body></html>`,
})

// Opening the link only shows a button, because some inboxes open every
// link to scan it. Pressing the button, or an inbox's own Unsubscribe
// button, sends the POST that turns the emails off.
exports.handler = async (event) => {
  const { u: userId, k: kind, t: token } = event.queryStringParameters || {}
  if (!isValid(userId, kind, token)) {
    return page(400, 'This link doesn\'t work', '<p>You can change your emails in <a href="/settings">Account Settings</a>.</p>')
  }
  if (event.httpMethod !== 'POST') {
    return page(200, 'Turn off these emails?', `<p>You'll stop getting ${KINDS[kind]} from Coaches Pay Coaches.</p>
<form method="post"><button style="background:#FDFB54;color:#0D3247;border:2px solid #0D3247;border-radius:8px;padding:12px 24px;font-size:15px;font-weight:700;cursor:pointer;">Turn off</button></form>`)
  }
  const { error } = await supabaseAdmin.from('email_preferences').update({ [kind]: false }).eq('user_id', userId)
  if (error) {
    console.error('unsubscribe failed:', error.message)
    return page(500, 'Something went wrong', '<p>Please try again, or turn these off in <a href="/settings">Account Settings</a>.</p>')
  }
  return page(200, 'These emails are off', '<p>You can turn them back on any time in <a href="/settings">Account Settings</a>.</p>')
}
