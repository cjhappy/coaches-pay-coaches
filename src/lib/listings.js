import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import { CATALOG_SELECT, CATALOG_PAGE } from './queries'
import { peek, remember } from './cache'

// Every listing a visitor can get, loaded once and shared by the homepage,
// Browse, the sport pages and "More resources". Filtering and searching
// happen in the browser, so they're instant.
//
// This suits hundreds of listings, up to a few thousand. Past that, move the
// filters and search back to the database.
const FRESH_MS = 60000
const state = { listings: undefined, failed: false, at: 0 }
const watchers = new Set()
let request = null

// Paid listings only show publicly once their seller can take payments.
// Free listings always show.
const canGet = l => l.price === 0 || !!l.profiles?.stripe_charges_enabled

function tidy(row) {
  const ratings = (row.reviews || []).map(r => r.rating)
  return { ...row, reviews: undefined, reviewCount: ratings.length, avgRating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0 }
}

async function load() {
  const rows = []
  for (let page = 0; ; page++) {
    const { data, error } = await supabase.from('listings').select(CATALOG_SELECT)
      .order('created_at', { ascending: false }).order('id', { ascending: true })
      .range(page * CATALOG_PAGE, (page + 1) * CATALOG_PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < CATALOG_PAGE) return rows.filter(canGet).map(tidy)
  }
}

export function refreshListings({ force = false } = {}) {
  if (request) return request
  if (!force && state.listings && Date.now() - state.at < FRESH_MS) return Promise.resolve()
  request = load().then(listings => {
    Object.assign(state, { listings, failed: false, at: Date.now() })
    remember('listings', listings, { keep: true })
  }).catch(err => {
    console.error('Could not load listings:', err.message)
    state.failed = true
  }).finally(() => {
    request = null
    watchers.forEach(tell => tell())
  })
  return request
}

// After a listing is added, changed or removed
export const listingsChanged = () => { state.at = 0 }

export const findListing = id => (state.listings || peek('listings'))?.find(l => l.id === id)

// `listings` is undefined until there's something to show
export function useListings() {
  const [, tell] = useState(0)
  if (!state.listings) state.listings = peek('listings')
  useEffect(() => {
    const watcher = () => tell(n => n + 1)
    watchers.add(watcher)
    refreshListings()
    return () => { watchers.delete(watcher) }
  }, [])
  return { listings: state.listings, failed: state.failed && !state.listings, retry: () => { state.failed = false; tell(n => n + 1); refreshListings({ force: true }) } }
}

// How a coach's work has been rated, across everything they've posted
export function useSellerStats(sellerId) {
  const { listings } = useListings()
  return sellerStats(listings, sellerId)
}
export function sellerStats(listings, sellerId) {
  const theirs = (listings || []).filter(l => l.seller_id === sellerId)
  const reviews = theirs.reduce((sum, l) => sum + l.reviewCount, 0)
  return { count: theirs.length, reviews, rating: reviews ? theirs.reduce((sum, l) => sum + l.avgRating * l.reviewCount, 0) / reviews : 0 }
}
