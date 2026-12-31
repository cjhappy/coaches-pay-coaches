import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { makePoll } from '../lib/polling'

const poll = makePoll({
  every: 45000,
  empty: 0,
  async load(userId) {
    const { data, error } = await supabase
      .from('conversations')
      .select('id, messages(count)')
      .or('buyer_id.eq.' + userId + ',seller_id.eq.' + userId)
      .eq('messages.read', false)
      .neq('messages.sender_id', userId)
    if (error) throw error
    return data.reduce((sum, c) => sum + (c.messages?.[0]?.count || 0), 0)
  },
})

export const useUnreadMessages = () => poll.use(useAuth().user?.id)
// After opening a conversation, so the badge clears right away
export const recheckUnread = poll.check
