import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import { peek, remember } from './cache'

const NEW_DAYS = 14
let request = null
const toMap = rows => new Map((rows || []).map(b => [b.listing_id, b]))

function loadBadges() {
  request ??= supabase.rpc('listing_badges', undefined, { get: true }).then(({ data, error }) => {
    if (error) { console.error('Could not load badges:', error.message); request = null }
    else remember('badges', data, { keep: true })
    return toMap(data)
  })
  return request
}

export function useBadges(listing) {
  const [badges, setBadges] = useState(() => { const saved = peek('badges'); return saved ? toMap(saved) : null })
  useEffect(() => {
    let current = true
    loadBadges().then(map => { if (current) setBadges(map) })
    return () => { current = false }
  }, [])
  const badge = badges?.get(listing.id)
  return {
    bestSeller: !!badge?.best_seller,
    buyers: badge?.buyers_at_least || null,
    isNew: Date.now() - new Date(listing.created_at) < NEW_DAYS * 86400000,
  }
}
