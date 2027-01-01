import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useIsSaved, noteSaved } from '../lib/savedListings'
import { authPath } from '../lib/authPath'

export default function SaveButton({ listingId, dark, size = 'normal' }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const saved = useIsSaved(user?.id, listingId)
  const [loading, setLoading] = useState(false)

  async function toggle(e) {
    e.stopPropagation()
    if (!user) { navigate(authPath()); return }
    setLoading(true)
    const { error } = saved
      ? await supabase.from('saved_listings').delete().eq('user_id', user.id).eq('listing_id', listingId)
      : await supabase.from('saved_listings').insert({ user_id: user.id, listing_id: listingId })
    // 23505: already saved, from another tab
    if (error && error.code !== '23505') console.error('Could not update saved listing:', error.message)
    else noteSaved(listingId, !saved)
    setLoading(false)
  }

  if (saved === null) return null

  const iconSize = size === 'small' ? 16 : 20
  const padding = size === 'small' ? '6px' : '8px'

  return (
    <button
      onClick={toggle}
      disabled={loading}
      aria-label={saved ? 'Remove from saved' : 'Save for later'}
      title={saved ? 'Remove from saved' : 'Save for later'}
      style={{
        background: dark ? 'rgba(255,255,255,0.08)' : 'var(--white)',
        border: `1.5px solid ${saved ? 'var(--navy)' : dark ? 'rgba(255,255,255,0.2)' : 'var(--border-on-cream)'}`,
        borderRadius: '8px',
        padding,
        minWidth: '44px',
        minHeight: '44px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        transition: 'all .15s'
      }}
    >
      <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill={saved ? 'var(--yellow)' : 'none'} stroke={saved ? 'var(--navy)' : (dark ? '#D2D1C4' : 'var(--navy)')} strokeWidth="2">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}
