import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import { forYouth } from './youth'
import { peek, remember } from './cache'

// Best sellers' ids, best first. undefined until known, [] if it can't load.
export function useBestSellers() {
  const [ids, setIds] = useState(() => peek('best'))
  useEffect(() => {
    let current = true
    supabase.rpc('best_selling_listings', { max_results: 24 }, { get: true }).then(({ data, error }) => {
      if (error) { console.error('Could not load best sellers:', error.message); if (current) setIds(before => before || []); return }
      const next = data.map(r => r.listing_id)
      remember('best', next, { keep: true })
      if (current) setIds(next)
    })
    return () => { current = false }
  }, [])
  return ids
}

// The first few best sellers, then everyone takes turns, newest first. So one
// coach who posts a lot at once never fills the whole first screen.
const TOP = 3
export function featuredOrder(listings, best = []) {
  const top = best.map(id => listings.find(l => l.id === id)).filter(Boolean).slice(0, TOP)
  const lines = new Map()
  for (const l of [...listings].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))) {
    if (top.includes(l)) continue
    lines.has(l.seller_id) ? lines.get(l.seller_id).push(l) : lines.set(l.seller_id, [l])
  }
  const rest = []
  for (let turn = 0; rest.length < listings.length - top.length; turn++) for (const line of lines.values()) if (line[turn]) rest.push(line[turn])
  // Then the ones for youth teams come first, since that's who we're here for
  return [...top, ...rest].sort((a, b) => forYouth(b) - forYouth(a))
}
