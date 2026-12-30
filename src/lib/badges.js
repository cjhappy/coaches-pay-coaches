import { useState, useEffect } from 'react'
import { supabase } from './supabase'

const NEW_DAYS = 14
let request = null

function loadBadges() {
  request ??= supabase.rpc('listing_badges').then(({ data, error }) => {
    if (error) { console.error('Could not load badges:', error.message); request = null }
    return new Map((data || []).map(b => [b.listing_id, b]))
  })
  return request
}

export function useBadges(listing) {
  const [badges, setBadges] = useState(null)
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
