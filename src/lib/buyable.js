// Must match PLATFORM_PERCENT and TRANSACTION_FEE in create-checkout.js
export function sellerEarnings(price) {
  const cents = Math.round(price * 100)
  return (cents - Math.round(cents * 0.12 + 99)) / 100
}
