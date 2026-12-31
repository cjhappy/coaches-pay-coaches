import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { makePoll } from '../lib/polling'

const NONE = []
const poll = makePoll({
  every: 60000,
  empty: NONE,
  async load(userId) {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)
    if (error) throw error
    return data || NONE
  },
})

export function useNotifications() {
  const { user } = useAuth()
  const notifications = poll.use(user?.id)
  const unreadCount = notifications.filter(n => !n.read).length

  async function markAllRead() {
    if (unreadCount === 0) return
    poll.set(notifications.map(n => ({ ...n, read: true })))
    await supabase.from('notifications').update({ read: true }).eq('user_id', user.id).eq('read', false)
  }

  return { notifications, unreadCount, markAllRead, refresh: poll.check }
}
