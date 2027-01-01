import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

// Every optional email is off until someone turns them on
const DEFAULTS = { message_emails: false, comment_emails: false, update_emails: false, weekly_recap: false, news_emails: false }

export function useEmailPreferences() {
  const { user } = useAuth()
  const userId = user?.id
  const [preferences, setPreferences] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!userId) return
    supabase.from('email_preferences').select('message_emails, comment_emails, update_emails, weekly_recap, news_emails').eq('user_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (error) setError("Couldn't load your email settings. Refresh the page to try again.")
        else setPreferences(data || DEFAULTS)
      })
  }, [userId])

  async function setPreference(key, value) {
    const before = preferences
    setError(null)
    setPreferences({ ...before, [key]: value })
    const { error } = await supabase.from('email_preferences').upsert({ user_id: userId, ...before, [key]: value })
    if (error) {
      setPreferences(before)
      setError("Couldn't save that. Please try again.")
    }
  }

  return { preferences, setPreference, error }
}
