import { supabase } from './supabase'

// Paid listings only show publicly once their seller can take payments.
// Free listings always show.

export async function getReadySellerIds() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('stripe_charges_enabled', true)
  if (error) throw error
  return data.map(p => p.id)
}

// Filter for .or() on a listings query
export function buyableFilter(readySellerIds) {
  return readySellerIds.length
    ? `price.eq.0,seller_id.in.(${readySellerIds.join(',')})`
    : 'price.eq.0'
}

// Must match PLATFORM_PERCENT and TRANSACTION_FEE in create-checkout.js
export function sellerEarnings(price) {
  const cents = Math.round(price * 100)
  return (cents - Math.round(cents * 0.12 + 99)) / 100
}
