import { supabase } from './supabase'

export const money = dollars => '$' + Number(dollars).toFixed(2)
const FIELDS = 'id, seller_id, title, description, price, created_at, seller:profiles(full_name, avatar_url, verified, stripe_charges_enabled), bundle_items(listings(id, title, sport, category, price, thumbnail_url, file_name))'

function tidy(row) {
  const items = row.bundle_items.map(i => i.listings).filter(Boolean)
  const separately = items.reduce((sum, l) => sum + Number(l.price), 0)
  const saves = Math.round((separately - row.price) * 100) / 100
  // create-checkout.js applies the same rule: 2 or more files, and cheaper than buying them one by one
  return { ...row, items, separately, saves, forSale: items.length >= 2 && saves > 0 && !!row.seller?.stripe_charges_enabled }
}

export async function getBundles({ id, sellerId } = {}) {
  let query = supabase.from('bundles').select(FIELDS).order('created_at', { ascending: false }).limit(200)
  if (id) query = query.eq('id', id)
  if (sellerId) query = query.eq('seller_id', sellerId)
  const { data, error } = await query
  if (error) throw error
  return data.map(tidy)
}
