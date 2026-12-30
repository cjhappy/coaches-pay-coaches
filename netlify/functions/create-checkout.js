const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY)
const { createClient } = require('@supabase/supabase-js')
const { MIN_PRICE, toCents, toDollars, platformFee, BuyerError, findCode, applyCode } = require('../lib/pricing')

const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

// Used only to verify the caller's identity from their access token.
// Uses the anon key on purpose — auth.getUser() doesn't need elevated privileges.
const supabaseAuth = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
)

const MAX_QUANTITY = 50
const ALLOWED_ORIGIN = process.env.SITE_URL || 'https://coachespaycoaches.org'

// Works out what is being bought and its price. Every price comes from the
// database, never from the browser.
async function getOrder({ listingId, bundleId, license, code }) {
  if (bundleId) {
    const { data: bundle, error } = await supabaseAdmin
      .from('bundles')
      .select('*, profiles(stripe_account_id, full_name, stripe_charges_enabled, stripe_payouts_enabled), bundle_items(listings(id, title, price, seller_id))')
      .eq('id', bundleId)
      .maybeSingle()
    if (error) throw error
    const items = (bundle?.bundle_items || []).map(i => i.listings).filter(l => l && l.seller_id === bundle.seller_id)
    const separately = items.reduce((sum, l) => sum + toCents(l.price), 0)
    // Its listings can change after a bundle is made
    if (items.length < 2 || toCents(bundle.price) >= separately) throw new BuyerError('This bundle is no longer available.')
    return {
      seller: bundle.profiles, sellerId: bundle.seller_id, price: toCents(bundle.price),
      name: bundle.title, description: `Bundle of ${items.length} resources`, page: `/bundle/${bundle.id}`,
      metadata: {
        listing_id: items[0].id, listing_ids: items.map(l => l.id).join(','),
        bundle_id: bundle.id, bundle_title: bundle.title,
      },
    }
  }

  const { data: listing, error } = await supabaseAdmin
    .from('listings')
    .select('*, profiles(stripe_account_id, full_name, stripe_charges_enabled, stripe_payouts_enabled)')
    .eq('id', listingId)
    .single()
  if (error || !listing) throw new Error('Listing not found')

  const isTeam = license === 'team'
  if (isTeam && !listing.team_price) throw new BuyerError('This listing no longer has a team license.')
  let price = toCents(isTeam ? listing.team_price : listing.price)
  const metadata = { listing_id: listing.id, license: isTeam ? 'team' : 'single' }
  let description = `${listing.sport} · ${listing.category}`
  if (isTeam) description += ' · Team license, to share with your coaching staff'
  if (code) {
    const found = await findCode(supabaseAdmin, listing, code)
    price = applyCode(price, found)
    metadata.discount_code = found.code
    metadata.discount_code_id = found.id
    description += ` · ${found.percent_off}% off with ${found.code}`
  }
  return { seller: listing.profiles, sellerId: listing.seller_id, price, name: listing.title, description, page: `/listing/${listing.id}`, metadata }
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json'
  }

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' }

  try {
    // 1. If the request carries a Supabase session, verify it and check out
    // as that user. If it doesn't, this is a guest checkout — allowed on
    // purpose (no auth required), since anyone can browse and buy a
    // listing without an account. Stripe Checkout collects the guest's
    // email itself; we pick it up from the session in the webhook.
    const authHeader = event.headers.authorization || event.headers.Authorization
    const token = authHeader?.replace('Bearer ', '')
    let user = null

    if (token) {
      const { data, error: authError } = await supabaseAuth.auth.getUser(token)
      if (authError || !data.user) throw new Error('Not authenticated')
      user = data.user
    }

    const { listingId, bundleId, buyerId, quantity = 1, license = 'single', code } = JSON.parse(event.body)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new Error(`Quantity must be between 1 and ${MAX_QUANTITY}`)
    }
    const isGuest = !user

    // 2. If logged in, the caller can only ever check out as themselves
    if (!isGuest && buyerId !== user.id) throw new Error('You can only purchase on your own behalf')

    // 3. Never trust a client-supplied redirect origin — always use our own known site URL
    const returnUrl = ALLOWED_ORIGIN

    if (!['single', 'team'].includes(license)) throw new Error('Unknown license')
    if (license === 'team' && quantity !== 1) throw new Error('A team license is one per order')
    const order = await getOrder({ listingId, bundleId, license, code })
    if (order.price < MIN_PRICE) throw new Error('Price is below the minimum')
    if (user?.id === order.sellerId) throw new BuyerError("You can't buy your own resource.")

    const sellerStripeId = order.seller?.stripe_account_id
    if (!sellerStripeId) throw new Error('Seller has not connected Stripe yet')

    // Don't trust profiles.stripe_charges_enabled here — it's only ever
    // updated by the account.updated webhook, and if that webhook is
    // missing/misconfigured on the Stripe side the flag can be permanently
    // stale even though the seller's account is actually fine. Check Stripe
    // directly so a stale flag can never block (or wrongly allow) a sale,
    // and opportunistically self-heal the stored flag while we're at it.
    const sellerAccount = await stripe.accounts.retrieve(sellerStripeId)
    if (!sellerAccount.charges_enabled) {
      throw new Error('Seller has not finished Stripe onboarding yet')
    }

    if (
      sellerAccount.charges_enabled !== order.seller?.stripe_charges_enabled ||
      sellerAccount.payouts_enabled !== order.seller?.stripe_payouts_enabled
    ) {
      await supabaseAdmin
        .from('profiles')
        .update({
          stripe_charges_enabled: sellerAccount.charges_enabled,
          stripe_payouts_enabled: sellerAccount.payouts_enabled,
        })
        .eq('id', order.sellerId)
    }

    const totalInCents = order.price * quantity
    const platformFeeInCents = platformFee(totalInCents)

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: order.name,
            description: order.description,
          },
          unit_amount: order.price,
        },
        quantity,
      }],
      mode: 'payment',
      // Stripe substitutes {CHECKOUT_SESSION_ID} itself — guests land on a
      // public confirmation page (they have no session to view /purchases
      // with), told to check their email for the download link.
      success_url: isGuest
        ? `${returnUrl}/checkout-success?session_id={CHECKOUT_SESSION_ID}`
        : `${returnUrl}/purchases?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${returnUrl}${order.page}?cancelled=true`,
      payment_intent_data: {
        application_fee_amount: platformFeeInCents,
        transfer_data: { destination: sellerStripeId },
      },
      metadata: {
        ...order.metadata,
        buyer_id: isGuest ? '' : buyerId,
        is_guest: isGuest ? 'true' : 'false',
        seller_id: order.sellerId,
        quantity,
        amount_total: toDollars(totalInCents),
        amount_platform: toDollars(platformFeeInCents),
        amount_seller: toDollars(totalInCents - platformFeeInCents),
      }
    })

    return { statusCode: 200, headers, body: JSON.stringify({ url: session.url }) }
  } catch (err) {
    if (err instanceof BuyerError) return { statusCode: 400, headers, body: JSON.stringify({ error: err.message, forBuyer: true }) }
    console.error('create-checkout failed:', err.message)
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) }
  }
}
