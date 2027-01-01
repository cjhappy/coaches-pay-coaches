import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { peek, remember } from './cache'

// Original Coaches (called "founding" in the code and database): the first 50 coaches to post a listing. The database hands out the numbers
// (give_founding_number), so nobody can pick their own.
export const FOUNDING_SPOTS = 50
export const isFounding = coach => coach?.founding_number > 0

const KEY = 'founding'
export function useFounding() {
  const [coaches, setCoaches] = useState(() => peek(KEY))
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let here = true
    supabase.from('profiles').select('id,full_name,handle,avatar_url,main_sport,founding_number').not('founding_number', 'is', null).order('founding_number')
      .then(({ data, error }) => {
        if (error || !data) { if (here) setFailed(true); return }
        remember(KEY, data, { keep: true })
        if (here) setCoaches(data)
      })
    return () => { here = false }
  }, [])
  const left = coaches ? FOUNDING_SPOTS - (coaches.at(-1)?.founding_number || 0) : undefined
  return { coaches, left, full: left === 0, failed }
}
