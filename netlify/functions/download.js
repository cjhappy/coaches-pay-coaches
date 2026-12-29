const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY)
const { createClient } = require('@supabase/supabase-js')
const { reply } = require('../lib/http')

const supabaseAdmin = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

const LINK_SECONDS = 60 * 10
const SESSION_DAYS = 7

async function signedUrl(path) {
  const { data, error } = await supabaseAdmin.storage.from('listings-files').createSignedUrl(path, LINK_SECONDS)
  if (error || !data?.signedUrl) throw new Error(`Could not sign ${path}: ${error?.message || 'no URL returned'}`)
  return data.signedUrl
}

// Hands out a short-lived file link for either:
//  - { sessionId }: a paid Stripe checkout. Stripe is asked directly, so
//    this works even if saving the order or emailing the buyer failed.
//  - { listingId }: a free listing, with no account needed.
exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return reply(200, {})
  try {
    const { sessionId, listingId } = JSON.parse(event.body || '{}')

    if (sessionId) {
      if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return reply(400, { error: 'Unknown order' })
      let session
      try {
        session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge'] })
      } catch (err) {
        if (err.code === 'resource_missing') return reply(404, { error: 'Unknown order' })
        throw err
      }
      const charge = session.payment_intent?.latest_charge
      if (session.payment_status !== 'paid') return reply(409, { error: 'Payment has not finished yet' })
      if (charge?.refunded || charge?.disputed) return reply(403, { error: 'This order was refunded or disputed' })
      if (Date.now() / 1000 - session.created > SESSION_DAYS * 86400) return reply(410, { error: 'This page has expired' })

      const [{ data: listing }, { data: orders }] = await Promise.all([
        supabaseAdmin.from('listings').select('title, file_url').eq('id', session.metadata.listing_id).maybeSingle(),
        supabaseAdmin.from('purchases').select('listing_title, listing_file_url').eq('stripe_session_id', session.id).limit(1),
      ])
      const path = listing?.file_url || orders?.[0]?.listing_file_url
      if (!path) throw new Error(`No file found for paid session ${session.id}`)
      return reply(200, { url: await signedUrl(path), title: listing?.title || orders?.[0]?.listing_title })
    }

    const { data: listing, error } = await supabaseAdmin
      .from('listings').select('title, price, file_url').eq('id', listingId).maybeSingle()
    if (error) throw error
    if (!listing || Number(listing.price) !== 0 || !listing.file_url) return reply(403, { error: 'This file is not free' })
    return reply(200, { url: await signedUrl(listing.file_url), title: listing.title })
  } catch (err) {
    console.error('download failed:', err.message)
    return reply(500, { error: 'Could not get the file' })
  }
}
