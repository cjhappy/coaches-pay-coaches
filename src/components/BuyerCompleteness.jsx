import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import SetupCard from './SetupCard'

export default function BuyerCompleteness({ profile }) {
  const navigate = useNavigate()
  const [purchaseCount, setPurchaseCount] = useState(null)
  const [followCount, setFollowCount] = useState(null)

  useEffect(() => {
    if (!profile?.id) return
    supabase.from('purchases').select('id', { count: 'exact', head: true }).eq('buyer_id', profile.id)
      .then(({ count }) => setPurchaseCount(count || 0))
    supabase.from('followers').select('id', { count: 'exact', head: true }).eq('follower_id', profile.id)
      .then(({ count }) => setFollowCount(count || 0))
  }, [profile?.id])

  // Wait until both counts are in before deciding whether to show this at
  // all — showing it briefly and then hiding it looks broken.
  if (purchaseCount === null || followCount === null) return null

  return (
    <SetupCard title="Getting started" steps={[
      { label: 'Say what you coach', done: !!profile?.main_sport, go: () => navigate('/welcome'), cta: 'Set Up' },
      { label: 'Get your first resource', done: purchaseCount > 0, go: () => navigate('/marketplace'), cta: 'Browse' },
      { label: 'Follow a coach you like', done: followCount > 0, go: () => navigate('/coaches'), cta: 'Find Coaches' },
      { label: 'Add a profile photo', done: !!profile?.avatar_url, go: () => navigate('/settings'), cta: 'Add Photo' },
    ]} />
  )
}
