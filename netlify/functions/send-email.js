const { Resend } = require('resend')

const resend = new Resend(process.env.RESEND_API_KEY)

// Resend does not throw when it refuses an email — it resolves with
// { error }. Turn that into a real error so failures are never logged as sent.
const FROM = 'Coaches Pay Coaches <noreply@coachespaycoaches.org>'
const esc = (text) => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const emailButton = (url, label) => `<a href="${esc(url)}" style="display:inline-block;background:#FDFB54;border-radius:8px;padding:12px 28px;font-weight:800;font-size:14px;color:#0D3247;text-decoration:none;">${label}</a>`
const simpleEmail = (title, body) => `<!DOCTYPE html>
<html><body style="margin:0;padding:40px 20px;background:#0D3247;font-family:Arial,sans-serif;">
<div style="max-width:520px;margin:0 auto;background:#123c53;border-radius:16px;padding:36px;">
<div style="margin:0 0 24px;"><img src="https://coachespaycoaches.org/email-logo.png" width="230" height="28" alt="Coaches Pay Coaches" style="display:block;border:0;color:#FDFB54;font-weight:800;font-size:16px;"></div>
<h1 style="font-size:24px;color:#ffffff;margin:0 0 16px;">${title}</h1>${body}
</div></body></html>`

async function sendEmail(message) {
  const { data, error } = await resend.emails.send(message)
  if (error) throw new Error(`Resend refused email: ${error.message || error.name}`)
  return data
}

// This function is only ever called server-to-server, by our own stripe-webhook
// function — never directly from the browser. INTERNAL_FUNCTION_SECRET is a
// shared secret only our own functions know, so a stranger can't call this
// endpoint directly to send arbitrary emails from our domain.
exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json' }

  try {
    const internalSecret = event.headers['x-internal-secret']
    if (!internalSecret || internalSecret !== process.env.INTERNAL_FUNCTION_SECRET) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: 'Unauthorized' }) }
    }

    const { type, data } = JSON.parse(event.body)

    if (type === 'welcome') {
      await sendEmail({
        from: 'Coaches Pay Coaches <noreply@coachespaycoaches.org>',
        to: data.sellerEmail,
        subject: 'Welcome to Coaches Pay Coaches — let\'s get you set up 🏆',
        html: `
          <!DOCTYPE html>
          <html>
          <body style="margin:0;padding:0;background:#0D3247;font-family:Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;padding:40px 20px;">
              <tr><td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#123c53;border:1px solid rgba(255,255,255,0.07);border-radius:16px;overflow:hidden;">
                  <tr>
                    <td style="background:#0D3247;padding:24px 40px;border-bottom:1px solid rgba(255,255,255,0.07);">
                      <img src="https://coachespaycoaches.org/email-logo.png" width="230" height="28" alt="Coaches Pay Coaches" style="display:block;border:0;color:#FDFB54;font-weight:800;font-size:16px;">
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:40px;">
                      <p style="font-weight:900;font-size:28px;text-transform:uppercase;color:#ffffff;margin:0 0 8px;">Welcome, ${data.sellerName}! 🎉</p>
                      <p style="color:#7a95ae;font-size:15px;line-height:1.7;margin:0 0 28px;">You're in. Here's how to start turning your coaching materials into income.</p>

                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;border-radius:10px;padding:20px;margin-bottom:28px;">
                        <tr><td style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <span style="color:#FDFB54;font-weight:900;">1.</span>
                          <span style="color:#ffffff;font-size:13px;"> &nbsp;Connect Stripe (your paid listings stay hidden until you do)</span>
                        </td></tr>
                        <tr><td style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <span style="color:#FDFB54;font-weight:900;">2.</span>
                          <span style="color:#ffffff;font-size:13px;"> &nbsp;Upload your first listing</span>
                        </td></tr>
                        <tr><td style="padding:8px 0;">
                          <span style="color:#FDFB54;font-weight:900;">3.</span>
                          <span style="color:#ffffff;font-size:13px;"> &nbsp;Share your listing link and start earning</span>
                        </td></tr>
                      </table>

                      <p style="color:#7a95ae;font-size:13px;line-height:1.6;margin:0 0 20px;">We've attached our full onboarding guide — walk through it at your own pace, or jump straight into your store below.</p>

                      <table cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background:#FDFB54;border-radius:8px;">
                            <a href="https://coachespaycoaches.org/seller" style="display:inline-block;padding:12px 28px;font-weight:800;font-size:14px;text-transform:uppercase;color:#0D3247;text-decoration:none;">
                              Go To Your Store →
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="background:#0D3247;padding:18px 40px;border-top:1px solid rgba(255,255,255,0.07);">
                      <p style="color:#7a95ae;font-size:12px;margin:0;">© 2026 Coaches Pay Coaches · <a href="https://coachespaycoaches.org" style="color:#FDFB54;text-decoration:none;">coachespaycoaches.org</a></p>
                    </td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </body>
          </html>
        `,
        attachments: [{
          path: 'https://coachespaycoaches.org/onboarding-guide.pdf',
          filename: 'CPC-Onboarding-Guide.pdf'
        }]
      })
    }

    if (type === 'downloads') {
      await sendEmail({
        from: FROM,
        to: data.to,
        subject: 'Your download links 📥',
        html: simpleEmail('Your Download Links', `
          <p style="color:#a9bdc9;font-size:15px;line-height:1.7;margin:0 0 24px;">Here are new links for everything you bought. They work for 30 days, so save a copy of each file.</p>
          ${data.items.map(i => `
          <p style="color:#ffffff;font-size:15px;font-weight:700;margin:0 0 8px;">${esc(i.title)}</p>
          <p style="margin:0 0 24px;">${emailButton(i.url, 'Download')}</p>`).join('')}
          <p style="color:#a9bdc9;font-size:12.5px;line-height:1.6;margin:0;">Didn't ask for this? You can ignore it.</p>`)
      })
    }

    if (type === 'message') {
      await sendEmail({
        from: FROM,
        to: data.to,
        subject: `New message from ${data.senderName}`,
        headers: { 'List-Unsubscribe': `<${data.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        html: simpleEmail(`${esc(data.senderName)} sent you a message`, `
          ${data.listingTitle ? `<p style="color:#a9bdc9;font-size:14px;margin:0 0 16px;">About: ${esc(data.listingTitle)}</p>` : ''}
          <p style="color:#ffffff;font-size:15px;line-height:1.7;margin:0 0 24px;padding:16px;background:#0D3247;border-radius:8px;white-space:pre-line;">${esc(data.preview)}</p>
          <p style="margin:0 0 20px;">${emailButton('https://coachespaycoaches.org/messages?convo=' + encodeURIComponent(data.conversationId), 'Read and Reply')}</p>
          <p style="color:#a9bdc9;font-size:12.5px;line-height:1.6;margin:0;">Reply on the site. Replies to this email aren't delivered. <a href="${esc(data.unsubscribeUrl)}" style="color:#FDFB54;">Turn off these emails</a>.</p>`)
      })
    }

    if (type === 'file_update') {
      await sendEmail({
        from: FROM,
        to: data.to,
        subject: `New version: ${data.listingTitle}`,
        headers: { 'List-Unsubscribe': `<${data.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        html: simpleEmail('Something you bought was updated', `
          <p style="color:#a9bdc9;font-size:15px;line-height:1.7;margin:0 0 20px;">${esc(data.sellerName)} added a new version of <strong style="color:#ffffff;">${esc(data.listingTitle)}</strong>. It's free for you.</p>
          ${data.note ? `<p style="color:#ffffff;font-size:15px;line-height:1.7;margin:0 0 24px;padding:16px;background:#0D3247;border-radius:8px;white-space:pre-line;">${esc(data.note)}</p>` : ''}
          <p style="margin:0 0 20px;">${emailButton('https://coachespaycoaches.org/purchases', 'Open My Library')}</p>
          <p style="color:#a9bdc9;font-size:12.5px;line-height:1.6;margin:0;"><a href="${esc(data.unsubscribeUrl)}" style="color:#FDFB54;">Turn off these emails</a>.</p>`)
      })
    }

    if (type === 'recap') {
      const count = (n, one, many) => `${n} ${n === 1 ? one : many}`
      const stat = (value, label) => `<tr><td style="padding:10px 0;border-bottom:1px solid #1d4d68;color:#a9bdc9;font-size:14px;">${label}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #1d4d68;color:#ffffff;font-size:18px;font-weight:800;">${value}</td></tr>`
      const rows = [
        data.is_seller && stat(data.sales, 'Sales'),
        data.is_seller && stat(`$${Number(data.earnings).toFixed(2)}`, 'You earned'),
        data.is_seller && stat(data.views, 'Listing views'),
        (data.is_seller || data.followers > 0) && stat(data.followers, 'New followers'),
        data.reviews > 0 && stat(data.reviews, 'New reviews'),
        data.comments > 0 && stat(data.comments, 'New comments'),
      ].filter(Boolean).join('')
      const firstName = String(data.name || 'Coach').trim().split(/\s+/)[0]
      await sendEmail({
        from: FROM,
        to: data.to,
        subject: data.sales > 0 ? `Your week: ${count(data.sales, 'sale', 'sales')}, $${Number(data.earnings).toFixed(2)} earned` : 'Your week on Coaches Pay Coaches',
        headers: { 'List-Unsubscribe': `<${data.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        html: simpleEmail(`Your week, ${esc(firstName)}`, `
          ${rows ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">${rows}</table>` : ''}
          ${data.top_listing ? `<p style="color:#ffffff;font-size:14px;line-height:1.6;margin:0 0 24px;"><span style="color:#a9bdc9;">Most viewed:</span> ${esc(data.top_listing)}</p>` : ''}
          ${data.unread > 0 ? `<p style="color:#ffffff;font-size:15px;margin:0 0 14px;">You have ${count(data.unread, 'unread message', 'unread messages')}.</p><p style="margin:0 0 28px;">${emailButton('https://coachespaycoaches.org/messages', 'Read Messages')}</p>` : ''}
          ${data.new_listings.length ? `<p style="color:#a9bdc9;font-size:14px;margin:0 0 10px;">New from coaches you follow</p>${data.new_listings.map(l => `<p style="margin:0 0 10px;font-size:15px;"><a href="https://coachespaycoaches.org/listing/${encodeURIComponent(l.id)}" style="color:#FDFB54;font-weight:700;">${esc(l.title)}</a> <span style="color:#a9bdc9;">by ${esc(l.coach)}</span></p>`).join('')}<div style="height:18px;"></div>` : ''}
          ${!rows && !data.unread && !data.new_listings.length ? '<p style="color:#a9bdc9;font-size:15px;line-height:1.7;margin:0 0 24px;">It was a quiet week. Nothing new to report.</p>' : ''}
          <p style="margin:0 0 24px;">${emailButton('https://coachespaycoaches.org/' + (data.is_seller ? 'seller' : 'dashboard'), data.is_seller ? 'Open My Store' : 'Open My Dashboard')}</p>
          <p style="color:#a9bdc9;font-size:12.5px;line-height:1.6;margin:0;">You turned on the weekly recap. <a href="${esc(data.unsubscribeUrl)}" style="color:#FDFB54;">Turn off these emails</a>.</p>`)
      })
    }

    if (type === 'order_alert') {
      const row = (label, value) => value ? `<p style="color:#ffffff;font-size:14px;line-height:1.6;margin:0 0 6px;"><span style="color:#a9bdc9;">${label}:</span> ${esc(value)}</p>` : ''
      await sendEmail({
        from: FROM,
        to: data.to,
        subject: data.test ? 'Test: order alerts are working' : `⚠️ Order problem: ${data.listingTitle || 'a purchase'}`,
        html: data.test
          ? simpleEmail('Alerts Are Working', '<p style="color:#a9bdc9;font-size:15px;line-height:1.7;margin:0;">This is only a test. You\'ll get an email like this if a buyer pays and their order or download email fails.</p>')
          : simpleEmail('A Buyer May Not Have Their File', `
          <p style="color:#a9bdc9;font-size:15px;line-height:1.7;margin:0 0 20px;">Someone paid, but finishing their order failed. Stripe will keep retrying for up to three days. Check with the buyer if they haven't gotten their file.</p>
          ${row('Resource', data.listingTitle)}${row('Buyer', data.buyerEmail)}${row('Paid', data.amount)}${row('Problem', data.problem)}
          ${data.paymentId ? `<p style="margin:20px 0 0;">${emailButton('https://dashboard.stripe.com/payments/' + encodeURIComponent(data.paymentId), 'Open in Stripe')}</p>` : ''}`)
      })
    }

    if (type === 'dispute') {
      await sendEmail({
        from: 'Coaches Pay Coaches <noreply@coachespaycoaches.org>',
        to: data.to,
        subject: `⚠️ Payment disputed — "${data.listingTitle}"`,
        html: `
          <!DOCTYPE html>
          <html>
          <body style="margin:0;padding:0;background:#0D3247;font-family:Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;padding:40px 20px;">
              <tr><td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#123c53;border:1px solid rgba(220,80,80,0.25);border-radius:16px;overflow:hidden;">
                  <tr>
                    <td style="background:#0D3247;padding:24px 40px;border-bottom:1px solid rgba(255,255,255,0.07);">
                      <img src="https://coachespaycoaches.org/email-logo.png" width="230" height="28" alt="Coaches Pay Coaches" style="display:block;border:0;color:#FDFB54;font-weight:800;font-size:16px;">
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:40px;">
                      <p style="font-weight:900;font-size:26px;text-transform:uppercase;color:#ffffff;margin:0 0 8px;">⚠️ Payment Disputed</p>
                      <p style="color:#7a95ae;font-size:15px;line-height:1.7;margin:0 0 20px;">
                        ${data.isAdmin
                          ? `A buyer has disputed a charge for <strong style="color:#ffffff;">${data.sellerName}</strong>'s listing.`
                          : `A buyer has disputed their payment for your listing. Stripe may place a temporary hold on the disputed amount while this is reviewed.`}
                      </p>

                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;border-radius:10px;padding:20px;margin-bottom:20px;">
                        <tr><td style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <span style="color:#7a95ae;font-size:13px;">Listing</span>
                          <span style="color:#ffffff;font-size:13px;float:right;">${data.listingTitle}</span>
                        </td></tr>
                        <tr><td style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <span style="color:#7a95ae;font-size:13px;">Disputed Amount</span>
                          <span style="color:#e05c5c;font-size:16px;font-weight:900;float:right;">$${data.amount}</span>
                        </td></tr>
                        <tr><td style="padding:6px 0;">
                          <span style="color:#7a95ae;font-size:13px;">Reason</span>
                          <span style="color:#ffffff;font-size:13px;float:right;text-transform:capitalize;">${(data.reason || 'unspecified').replace(/_/g, ' ')}</span>
                        </td></tr>
                      </table>

                      <p style="color:#7a95ae;font-size:13px;line-height:1.6;margin:0;">
                        Respond to this dispute directly in your Stripe dashboard — evidence is usually due within a set window from Stripe, so don't wait.
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td style="background:#0D3247;padding:18px 40px;border-top:1px solid rgba(255,255,255,0.07);">
                      <p style="color:#7a95ae;font-size:12px;margin:0;">© 2026 Coaches Pay Coaches · <a href="https://coachespaycoaches.org" style="color:#FDFB54;text-decoration:none;">coachespaycoaches.org</a></p>
                    </td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </body>
          </html>
        `
      })
    }

    if (type === 'comment') {
      await sendEmail({
        from: 'Coaches Pay Coaches <noreply@coachespaycoaches.org>',
        to: data.sellerEmail,
        headers: { 'List-Unsubscribe': `<${data.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        subject: `New comment on "${data.listingTitle}" 💬`,
        html: `
          <!DOCTYPE html>
          <html>
          <body style="margin:0;padding:0;background:#0D3247;font-family:Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;padding:40px 20px;">
              <tr><td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#123c53;border:1px solid rgba(255,255,255,0.07);border-radius:16px;overflow:hidden;">
                  <tr>
                    <td style="background:#0D3247;padding:24px 40px;border-bottom:1px solid rgba(255,255,255,0.07);">
                      <img src="https://coachespaycoaches.org/email-logo.png" width="230" height="28" alt="Coaches Pay Coaches" style="display:block;border:0;color:#FDFB54;font-weight:800;font-size:16px;">
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:40px;">
                      <p style="font-weight:900;font-size:26px;text-transform:uppercase;color:#ffffff;margin:0 0 8px;">New Comment 💬</p>
                      <p style="color:#7a95ae;font-size:15px;line-height:1.7;margin:0 0 20px;">${data.commenterName || 'Someone'} commented on <strong style="color:#ffffff;">${esc(data.listingTitle)}</strong>:</p>

                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;border-radius:10px;padding:18px 20px;margin-bottom:28px;">
                        <tr><td>
                          <p style="color:#ffffff;font-size:14px;line-height:1.6;margin:0;">"${esc(data.commentText)}"</p>
                        </td></tr>
                      </table>

                      <table cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background:#FDFB54;border-radius:8px;">
                            <a href="https://coachespaycoaches.org/listing/${esc(data.listingId)}" style="display:inline-block;padding:12px 28px;font-weight:800;font-size:14px;text-transform:uppercase;color:#0D3247;text-decoration:none;">
                              View & Reply →
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="background:#0D3247;padding:18px 40px;border-top:1px solid rgba(255,255,255,0.07);">
                      <p style="color:#7a95ae;font-size:12px;margin:0 0 8px;"><a href="${esc(data.unsubscribeUrl)}" style="color:#FDFB54;">Turn off comment emails</a></p>
                      <p style="color:#7a95ae;font-size:12px;margin:0;">© 2026 Coaches Pay Coaches · <a href="https://coachespaycoaches.org" style="color:#FDFB54;text-decoration:none;">coachespaycoaches.org</a></p>
                    </td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </body>
          </html>
        `
      })
    }

    if (type === 'sale') {
      // Seller and buyer emails are independent — previously a single
      // try/catch around both meant a failure sending to one address (e.g.
      // Resend rejecting a malformed guest checkout email) silently killed
      // the other send too, since the throw jumped straight to the outer
      // catch before the second resend.emails.send() call ever ran.
      const results = { seller: 'skipped', buyer: 'skipped' }

      // Email to seller (skipped when the webhook is only retrying the buyer)
      if (!data.buyerOnly) try {
      await sendEmail({
        from: 'Coaches Pay Coaches <noreply@coachespaycoaches.org>',
        to: data.sellerEmail,
        subject: 'You made a sale! 🏆',
        html: `
          <!DOCTYPE html>
          <html>
          <body style="margin:0;padding:0;background:#0D3247;font-family:Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;padding:40px 20px;">
              <tr><td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#123c53;border:1px solid rgba(255,255,255,0.07);border-radius:16px;overflow:hidden;">
                  <tr>
                    <td style="background:#0D3247;padding:24px 40px;border-bottom:1px solid rgba(255,255,255,0.07);">
                      <img src="https://coachespaycoaches.org/email-logo.png" width="230" height="28" alt="Coaches Pay Coaches" style="display:block;border:0;color:#FDFB54;font-weight:800;font-size:16px;">
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:40px;">
                      <p style="font-weight:900;font-size:28px;text-transform:uppercase;color:#ffffff;margin:0 0 8px;">You Made a Sale! 🎉</p>
                      <p style="color:#7a95ae;font-size:15px;line-height:1.7;margin:0 0 28px;">Great news, ${esc(data.sellerName)} — someone just purchased your resource.</p>

                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;border-radius:10px;padding:20px;margin-bottom:28px;">
                        <tr><td style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <span style="color:#7a95ae;font-size:13px;">Resource</span>
                          <span style="color:#ffffff;font-size:13px;float:right;">${esc(data.listingTitle)}${data.quantity > 1 ? ` × ${data.quantity} copies` : ''}</span>
                        </td></tr>
                        <tr><td style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <span style="color:#7a95ae;font-size:13px;">Sale Price</span>
                          <span style="color:#ffffff;font-size:13px;float:right;">$${data.amountTotal}</span>
                        </td></tr>
                        <tr><td style="padding:6px 0;">
                          <span style="color:#7a95ae;font-size:13px;">Your Earnings</span>
                          <span style="color:#FDFB54;font-size:16px;font-weight:900;float:right;">$${data.amountSeller}</span>
                        </td></tr>
                      </table>

                      <table cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background:#FDFB54;border-radius:8px;">
                            <a href="https://coachespaycoaches.org/seller" style="display:inline-block;padding:12px 28px;font-weight:800;font-size:14px;text-transform:uppercase;color:#0D3247;text-decoration:none;">
                              View Your Store →
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="background:#0D3247;padding:18px 40px;border-top:1px solid rgba(255,255,255,0.07);">
                      <p style="color:#7a95ae;font-size:12px;margin:0;">© 2026 Coaches Pay Coaches · <a href="https://coachespaycoaches.org" style="color:#FDFB54;text-decoration:none;">coachespaycoaches.org</a></p>
                    </td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </body>
          </html>
        `
      })
      results.seller = 'sent'
      } catch (err) {
        results.seller = 'failed'
        console.error('send-email (sale, seller leg) failed:', err.message)
      }

      // Email to buyer
      try {
      await sendEmail({
        from: 'Coaches Pay Coaches <noreply@coachespaycoaches.org>',
        to: data.buyerEmail,
        subject: 'Your purchase is ready! 📥',
        html: `
          <!DOCTYPE html>
          <html>
          <body style="margin:0;padding:0;background:#0D3247;font-family:Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;padding:40px 20px;">
              <tr><td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#123c53;border:1px solid rgba(255,255,255,0.07);border-radius:16px;overflow:hidden;">
                  <tr>
                    <td style="background:#0D3247;padding:24px 40px;border-bottom:1px solid rgba(255,255,255,0.07);">
                      <img src="https://coachespaycoaches.org/email-logo.png" width="230" height="28" alt="Coaches Pay Coaches" style="display:block;border:0;color:#FDFB54;font-weight:800;font-size:16px;">
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:40px;">
                      <p style="font-weight:900;font-size:28px;text-transform:uppercase;color:#ffffff;margin:0 0 8px;">Your Purchase is Ready! 📥</p>
                      <p style="color:#7a95ae;font-size:15px;line-height:1.7;margin:0 0 28px;">Thanks for your purchase, ${esc(data.buyerName)}! Your resource is ready to download.</p>

                      <table width="100%" cellpadding="0" cellspacing="0" style="background:#0D3247;border-radius:10px;padding:20px;margin-bottom:28px;">
                        <tr><td style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);">
                          <span style="color:#7a95ae;font-size:13px;">Resource</span>
                          <span style="color:#ffffff;font-size:13px;float:right;">${esc(data.listingTitle)}${data.quantity > 1 ? ` × ${data.quantity} copies` : ''}</span>
                        </td></tr>
                        <tr><td style="padding:6px 0;">
                          <span style="color:#7a95ae;font-size:13px;">Amount Paid</span>
                          <span style="color:#FDFB54;font-size:16px;font-weight:900;float:right;">$${data.amountTotal}</span>
                        </td></tr>
                      </table>

                      ${data.isTeam ? '<p style="color:#ffffff;font-size:14px;line-height:1.6;margin:0 0 24px;">Your team license lets you share this with your whole coaching staff.</p>' : ''}
                      ${data.downloads ? data.downloads.map(d => `<p style="color:#ffffff;font-size:15px;font-weight:700;margin:0 0 8px;">${esc(d.title)}</p><p style="margin:0 0 22px;">${emailButton(d.url, 'Download')}</p>`).join('') : `
                      <table cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="background:#FDFB54;border-radius:8px;">
                            <a href="${data.buyerDownloadUrl || 'https://coachespaycoaches.org/purchases'}" style="display:inline-block;padding:12px 28px;font-weight:800;font-size:14px;text-transform:uppercase;color:#0D3247;text-decoration:none;">
                              ${data.buyerDownloadUrl ? 'Download Now →' : 'Download Your Resource →'}
                            </a>
                          </td>
                        </tr>
                      </table>`}

                      ${data.isGuest ? `
                      <p style="color:#7a95ae;font-size:12.5px;line-height:1.6;margin:22px 0 0;">
                        ${data.downloads ? 'These links work' : 'This link works'} for 30 days. Lost it later? <a href="https://coachespaycoaches.org/find-order" style="color:#FDFB54;text-decoration:none;">Get a new link</a>. Want it saved somewhere permanent? <a href="https://coachespaycoaches.org/auth" style="color:#FDFB54;text-decoration:none;">Create a free account</a> with this same email and future purchases (and this one) will live in your library.
                      </p>
                      ` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style="background:#0D3247;padding:18px 40px;border-top:1px solid rgba(255,255,255,0.07);">
                      <p style="color:#7a95ae;font-size:12px;margin:0;">© 2026 Coaches Pay Coaches · <a href="https://coachespaycoaches.org" style="color:#FDFB54;text-decoration:none;">coachespaycoaches.org</a></p>
                    </td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </body>
          </html>
        `
      })
      results.buyer = 'sent'
      } catch (err) {
        results.buyer = 'failed'
        console.error('send-email (sale, buyer leg) failed:', err.message)
      }

      return { statusCode: 200, headers, body: JSON.stringify({ success: true, results }) }
    }

    return { statusCode: 200, headers, body: JSON.stringify({ success: true }) }
  } catch (err) {
    console.error('send-email failed:', err.message)
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) }
  }
}
