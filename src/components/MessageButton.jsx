import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { authPath } from '../lib/authPath'

export default function MessageButton({ sellerId, listingId, listingTitle, variant = 'ghost', style }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  async function handleMessage() {
    if (!user) { navigate(authPath()); return }
    if (user.id === sellerId) return
    setLoading(true)

    try {
      let query = supabase
        .from('conversations')
        .select('id')
        .eq('buyer_id', user.id)
        .eq('seller_id', sellerId)

      if (listingId) {
        query = query.eq('listing_id', listingId)
      } else {
        query = query.is('listing_id', null)
      }

      const { data: existing } = await query.order('created_at', { ascending: true }).limit(1).maybeSingle()

      if (existing) {
        navigate('/messages?convo=' + existing.id)
      } else {
        const { data: newConvo, error } = await supabase
          .from('conversations')
          .insert({
            buyer_id: user.id,
            seller_id: sellerId,
            listing_id: listingId || null
          })
          .select()
          .single()

        if (error) throw error
        navigate('/messages?convo=' + newConvo.id)
      }
    } catch (err) {
      console.error(err)
      alert('We could not open that conversation. Please try again.')
    }

    setLoading(false)
  }

  if (user?.id === sellerId) return null

  return (
    <button
      className={variant === 'ghost-dark' ? 'btn btn-ghost-dark' : 'btn btn-ghost'}
      style={{ padding: '10px 28px', ...style }}
      onClick={handleMessage}
      disabled={loading}
    >
      {loading ? 'Opening...' : 'Message Coach'}
    </button>
  )
}