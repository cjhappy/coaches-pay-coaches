// All amounts are in cents
const PLATFORM_PERCENT = 0.12
const TRANSACTION_FEE = 99 // once per order, not per copy
const MIN_PRICE = 300

const toCents = (dollars) => Math.round(Number(dollars) * 100)
const toDollars = (cents) => (cents / 100).toFixed(2)
const platformFee = (total) => Math.round(total * PLATFORM_PERCENT + TRANSACTION_FEE)
const discounted = (price, percentOff) => Math.round((price * (100 - percentOff)) / 100)

// Splits an amount by weight, so the parts always add up to exactly the total
function split(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0)
  let used = 0, seen = 0
  return weights.map((weight) => {
    seen += weight
    const upTo = Math.round((total * seen) / sum)
    const part = upTo - used
    used = upTo
    return part
  })
}

// An error whose message is meant for the buyer to read
class BuyerError extends Error {}

// Looks up a code for one listing. Throws a BuyerError if it can't be used.
async function findCode(supabaseAdmin, listing, text) {
  const code = String(text || '').trim().toUpperCase()
  const invalid = new BuyerError("That code doesn't work for this resource.")
  if (!/^[A-Z0-9]{3,20}$/.test(code)) throw invalid
  const { data, error } = await supabaseAdmin
    .from('discount_codes').select('*').eq('seller_id', listing.seller_id).eq('code', code).maybeSingle()
  if (error) throw error
  if (!data || !data.active || (data.listing_id && data.listing_id !== listing.id)) throw invalid
  if (data.expires_at && new Date(data.expires_at) <= new Date()) throw new BuyerError('That code has expired.')
  if (data.max_uses) {
    const { count, error: countError } = await supabaseAdmin
      .from('purchases').select('id', { count: 'exact', head: true }).eq('discount_code_id', data.id).eq('status', 'completed')
    if (countError) throw countError
    if (count >= data.max_uses) throw new BuyerError('That code has been used up.')
  }
  return data
}

function applyCode(price, code) {
  const reduced = discounted(price, code.percent_off)
  if (reduced < MIN_PRICE) throw new BuyerError('That code would bring the price under $3.00, the lowest we can charge.')
  return reduced
}

module.exports = { MIN_PRICE, toCents, toDollars, platformFee, split, BuyerError, findCode, applyCode }
