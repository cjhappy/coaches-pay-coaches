const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY)
const { createClient } = require('@supabase/supabase-js')
const { ADMIN_EMAILS, requestEmail } = require('../lib/email')
const { toCents, split } = require('../lib/pricing')

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

// Emails the admins once per order, however many times Stripe retries
async function alertAdmins(stripeEvent, problem) {
  const alertId = `alert_${stripeEvent.id}`
  try {
    const { data: sent } = await supabase
      .from('processed_webhook_events').select('id').eq('stripe_event_id', alertId).maybeSingle()
    if (sent) return

    const session = stripeEvent.data.object
    const { data: listing } = await supabase
      .from('listings').select('title').eq('id', session.metadata?.listing_id).maybeSingle()
    await requestEmail('order_alert', {
      to: ADMIN_EMAILS,
      problem,
      listingTitle: session.metadata?.bundle_title || listing?.title,
      buyerEmail: session.customer_details?.email || session.customer_email,
      amount: session.amount_total != null ? `$${(session.amount_total / 100).toFixed(2)}` : null,
      paymentId: session.payment_intent,
    })
    await supabase.from('processed_webhook_events').insert({ stripe_event_id: alertId })
  } catch (err) {
    console.error(`Could not alert admins about ${stripeEvent.id}:`, err.message)
  }
}

exports.handler = async (event) => {
  const sig = event.headers['stripe-signature']
  let stripeEvent

  // 1. Verify Stripe signature
  try {
    stripeEvent = stripe.webhooks.constructEvent(
      event.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    )
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message)
    return { statusCode: 400, body: 'Webhook Error: ' + err.message }
  }

  // 2. Success response. Failures return 500 instead, so Stripe retries.
  const response = { statusCode: 200, body: JSON.stringify({ received: true }) }

  // 3. Check for duplicate event
  const { data: existing, error: lookupError } = await supabase
    .from('processed_webhook_events')
    .select('id')
    .eq('stripe_event_id', stripeEvent.id)
    .maybeSingle()

  if (lookupError) {
    console.error('Idempotency lookup error:', lookupError.message)
    return { statusCode: 500, body: 'Event lookup failed' }
  }

  if (existing) {
    console.log(`Duplicate event skipped: ${stripeEvent.id}`)
    return response
  }

  // 4. Handle events
  try {
    if (stripeEvent.type === 'checkout.session.completed') {
      const session = stripeEvent.data.object
      const { listing_id, buyer_id, seller_id, amount_total, amount_seller, amount_platform, is_guest } = session.metadata
      const isGuest = is_guest === 'true' || !buyer_id
      // Checkouts started before the quantity option have no quantity
      const quantity = parseInt(session.metadata.quantity, 10) || 1

      // Stripe Checkout always collects an email in payment mode, even for
      // a guest with no account — that's the only contact info we have for
      // them, so it's what the download link gets sent to.
      const guestEmail = isGuest ? (session.customer_details?.email || session.customer_email || null) : null
      const guestName = isGuest ? (session.customer_details?.name || 'Coach') : null

      // A bundle has several listings. Everything else has one.
      const listingIds = session.metadata.listing_ids?.split(',') || [listing_id]
      const { data: foundListings, error: listingError } = await supabase
        .from('listings')
        .select('id, title, sport, category, price, thumbnail_url, file_name, file_url')
        .in('id', listingIds)
      if (listingError) throw new Error(`Listing lookup failed: ${listingError.message}`)
      const listings = listingIds.map(id => (foundListings || []).find(l => l.id === id)).filter(Boolean)
      const bundleTitle = session.metadata.bundle_title || null
      const isTeam = session.metadata.license === 'team'
      const listing = listings[0]
      const orderTitle = bundleTitle || (listing && listing.title + (isTeam ? ' (team license)' : ''))

      // A retry of this event may find the purchase already saved
      const { data: priorRows, error: priorError } = await supabase
        .from('purchases')
        .select('id')
        .eq('stripe_session_id', session.id)
        .limit(1)
      if (priorError) throw new Error(`Purchase lookup failed: ${priorError.message}`)
      const alreadySaved = (priorRows || []).length > 0

      if (!alreadySaved) {
        // One row per file, so the library, reviews and new versions work the
        // same for bundles. The money is shared out by each file's own price.
        const rows = listings.length ? listings : [null]
        const weights = rows.map(l => toCents(l?.price || 0))
        if (!weights.some(Boolean)) weights.fill(1)
        const totals = split(toCents(amount_total), weights)
        const fees = split(toCents(amount_platform), weights)
        const { error: purchaseError } = await supabase.from('purchases').insert(rows.map((l, i) => ({
          buyer_id: isGuest ? null : buyer_id,
          guest_email: guestEmail,
          listing_id: l?.id || listing_id,
          seller_id,
          quantity,
          license: isTeam ? 'team' : 'single',
          discount_code: session.metadata.discount_code || null,
          discount_code_id: session.metadata.discount_code_id || null,
          bundle_id: session.metadata.bundle_id || null,
          bundle_title: bundleTitle,
          amount_total: totals[i] / 100,
          amount_seller: (totals[i] - fees[i]) / 100,
          amount_platform: fees[i] / 100,
          stripe_session_id: session.id,
          // Disputes/chargebacks reference the payment_intent, not the
          // checkout session, so this is what lets the dispute handler below
          // find its way back to the right purchase rows.
          stripe_payment_intent_id: session.payment_intent || null,
          status: 'completed',
          // Becomes 'sent' once the buyer's email goes out. Admin flags the rest.
          delivery_status: 'pending',
          // Snapshot of listing at time of purchase
          listing_title: l?.title || null,
          listing_sport: l?.sport || null,
          listing_category: l?.category || null,
          listing_thumbnail_url: l?.thumbnail_url || null,
          listing_file_name: l?.file_name || null,
          listing_file_url: l?.file_url || null,
        })))
        if (purchaseError) throw new Error(`Purchase save failed: ${purchaseError.message}`)
      }
      // The rest of the bundle still goes out, and the admins hear about the gap
      if (listings.length && listings.length < listingIds.length) {
        await alertAdmins(stripeEvent, `${listingIds.length - listings.length} file(s) in this bundle were deleted before the order finished`)
      }

      const { data: seller } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('id', seller_id)
        .single()

      let buyerName = guestName
      let buyerEmail = guestEmail

      if (!isGuest) {
        const { data: buyer } = await supabase
          .from('profiles')
          .select('full_name, email')
          .eq('id', buyer_id)
          .single()

        buyerName = buyer?.full_name
        buyerEmail = buyer?.email

        if (!alreadySaved && listing && buyer && seller) {
          // In-app notification for the seller, alongside the email below.
          // Uses the service-role client, so this runs regardless of RLS.
          // (Guest buyers have no profile row to notify from, so this only
          // applies to logged-in purchases.)
          await supabase.from('notifications').insert({
            user_id: seller_id,
            type: 'sale',
            actor_id: buyer_id,
            actor_name: buyer.full_name,
            content_id: listing_id,
            content_title: orderTitle,
          })
        }
      }

      // Guests have no library to log back into, so instead of pointing
      // them at /purchases like the email does for logged-in buyers, hand
      // them a direct signed download link good for 30 days.
      const downloads = []
      if (isGuest) {
        for (const l of listings.filter(l => l.file_url)) {
          const { data: signed, error: signError } = await supabase.storage
            .from('listings-files')
            .createSignedUrl(l.file_url, 60 * 60 * 24 * 30)
          if (signError || !signed?.signedUrl) {
            throw new Error(`Download link failed for ${l.file_url}: ${signError?.message || 'no URL returned'}`)
          }
          downloads.push({ title: l.title, url: signed.signedUrl })
        }
      }

      if (!listing || !seller || !buyerEmail) {
        throw new Error(`Cannot email buyer for session ${session.id}: missing ${!listing ? 'listing' : !seller ? 'seller' : 'buyer email'}`)
      } else {
        // SITE_URL falling back here matters — without it, a missing env
        // var turns this into a fetch to "undefined/.netlify/...", which
        // throws and gets swallowed by the outer catch below with no
        // useful trace of why sale emails stopped going out.
        const siteUrl = process.env.SITE_URL || 'https://coachespaycoaches.org'
          const emailRes = await fetch(`${siteUrl}/.netlify/functions/send-email`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-internal-secret': process.env.INTERNAL_FUNCTION_SECRET
            },
            body: JSON.stringify({
              type: 'sale',
              data: {
                sellerEmail: seller.email,
                sellerName: seller.full_name,
                buyerEmail,
                buyerName,
                listingTitle: orderTitle,
                quantity,
                amountTotal: parseFloat(amount_total).toFixed(2),
                amountSeller: parseFloat(amount_seller).toFixed(2),
                buyerDownloadUrl: downloads.length === 1 ? downloads[0].url : null,
                downloads: downloads.length > 1 ? downloads : null,
                isTeam,
                isGuest,
                buyerOnly: alreadySaved,
              }
            })
          })
          if (!emailRes.ok) {
            throw new Error(`send-email (sale) returned ${emailRes.status}: ${await emailRes.text()}`)
          }
          const { results } = await emailRes.json()
          if (results?.buyer !== 'sent') {
            throw new Error(`Buyer email not sent for session ${session.id}`)
          }
          const { error: deliveryError } = await supabase
            .from('purchases').update({ delivery_status: 'sent' }).eq('stripe_session_id', session.id)
          if (deliveryError) console.error('Could not save delivery status:', deliveryError.message)
      }
    }

    if (stripeEvent.type === 'account.updated') {
      const account = stripeEvent.data.object
      await supabase
        .from('profiles')
        .update({
          stripe_charges_enabled: account.charges_enabled,
          stripe_payouts_enabled: account.payouts_enabled,
        })
        .eq('stripe_account_id', account.id)
    }

    // A dispute/chargeback previously went completely unhandled here — the
    // purchase record never reflected it and nobody was told. This finds
    // the purchase by payment_intent, flags it, and emails both the buyer's
    // seller (whose payout may get clawed back) and the platform admin.
    if (stripeEvent.type === 'charge.dispute.created') {
      const dispute = stripeEvent.data.object

      // A bundle has several rows for one payment
      const { data: disputed } = await supabase
        .from('purchases')
        .select('id, listing_title, bundle_title, seller_id')
        .eq('stripe_payment_intent_id', dispute.payment_intent)
      const purchase = disputed?.[0]
      const disputedTitle = purchase?.bundle_title || purchase?.listing_title

      if (purchase) {
        await supabase
          .from('purchases')
          .update({ status: 'disputed', dispute_status: dispute.status, dispute_reason: dispute.reason })
          .in('id', disputed.map(p => p.id))

        const { data: seller } = await supabase
          .from('profiles')
          .select('full_name, email')
          .eq('id', purchase.seller_id)
          .single()

        if (seller) {
          await supabase.from('notifications').insert({
            user_id: purchase.seller_id,
            type: 'dispute',
            content_id: purchase.id,
            content_title: disputedTitle,
          })
        }

        const disputeAmount = (dispute.amount / 100).toFixed(2)
        const recipients = [...ADMIN_EMAILS, seller?.email].filter(Boolean)

        const siteUrl = process.env.SITE_URL || 'https://coachespaycoaches.org'
        for (const to of recipients) {
          try {
            const emailRes = await fetch(`${siteUrl}/.netlify/functions/send-email`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-internal-secret': process.env.INTERNAL_FUNCTION_SECRET
              },
              body: JSON.stringify({
                type: 'dispute',
                data: {
                  to,
                  isAdmin: ADMIN_EMAILS.includes(to),
                  sellerName: seller?.full_name || 'Seller',
                  listingTitle: disputedTitle || 'a listing',
                  amount: disputeAmount,
                  reason: dispute.reason,
                  purchaseId: purchase.id,
                }
              })
            })
            if (!emailRes.ok) {
              console.error('send-email (dispute) returned', emailRes.status, await emailRes.text())
            }
          } catch (emailErr) {
            console.error('send-email (dispute) request failed:', emailErr.message)
          }
        }
      } else {
        console.error(`Dispute ${dispute.id} received for unknown payment_intent ${dispute.payment_intent}`)
      }
    }

  } catch (err) {
    console.error(`Error processing event ${stripeEvent.id}:`, err.message)
    if (stripeEvent.type === 'checkout.session.completed') await alertAdmins(stripeEvent, err.message)
    return { statusCode: 500, body: 'Processing failed' }
  }

  // 5. Mark as processed only once everything above worked
  const { error: insertError } = await supabase
    .from('processed_webhook_events')
    .insert({ stripe_event_id: stripeEvent.id })
  if (insertError) console.error('Failed to record event ID:', insertError.message)

  return response
}
