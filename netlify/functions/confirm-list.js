const { createClient } = require('@supabase/supabase-js')
const { isConfirm } = require('../lib/unsubscribe')
const { page } = require('../lib/page')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

// Some inboxes open every link to scan it, so opening this page isn't enough.
// For a person it goes on by itself. The button is there in case it doesn't.
exports.handler = async (event) => {
  const { u: id, t: token } = event.queryStringParameters || {}
  if (!isConfirm(id, token)) return page(400, "This link doesn't work", '<p>You can join again at the bottom of <a href="/">our home page</a>.</p>')
  if (event.httpMethod !== 'POST') {
    return page(200, 'One moment', `<form method="post" id="f"><button style="background:#FDFB54;color:#0D3247;border:2px solid #0D3247;border-radius:8px;padding:14px 26px;font-size:16px;font-weight:700;cursor:pointer;">Yes, Send Me News</button></form><script>document.getElementById('f').submit()</script>`)
  }
  const { error } = await supabaseAdmin.from('email_list').update({ confirmed_at: new Date().toISOString(), unsubscribed_at: null }).eq('id', id)
  if (error) {
    console.error('confirm-list failed:', error.message)
    return page(500, 'Something went wrong', '<p>Please open the link again in a minute.</p>')
  }
  return page(200, "You're on the list", '<p>We\'ll email you new plans and CPC news. Every email has a link to stop.</p><p><a href="/marketplace" style="color:#0D3247;font-weight:700;">See what\'s on CPC now</a></p>')
}
