import { useState, useEffect } from 'react'
import { supabase } from './supabase'

// Everything this person has saved, asked for once and shared by every card
let person = null, ids = null, request = null
const watchers = new Set()
const tellAll = () => watchers.forEach(tell => tell(n => n + 1))

function load(userId) {
  if (person !== userId) { person = userId; ids = null; request = null }
  if (ids || request) return
  request = supabase.from('saved_listings').select('listing_id').eq('user_id', userId).then(({ data, error }) => {
    if (person !== userId) return
    request = null
    if (error) { console.error('Could not load saved listings:', error.message); return }
    ids = new Set(data.map(s => s.listing_id))
    tellAll()
  })
}

export function noteSaved(listingId, saved) {
  if (!ids) return
  saved ? ids.add(listingId) : ids.delete(listingId)
  tellAll()
}

// null until it's known
export function useIsSaved(userId, listingId) {
  const [, tell] = useState(0)
  useEffect(() => {
    if (!userId) return
    watchers.add(tell)
    load(userId)
    return () => { watchers.delete(tell) }
  }, [userId])
  if (!userId) return false
  return person === userId && ids ? ids.has(listingId) : null
}
