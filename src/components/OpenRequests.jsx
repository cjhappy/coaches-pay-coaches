import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

// Shows sellers what coaches are asking for, their own sports first
export default function OpenRequests({ sports }) {
  const { user } = useAuth()
  const [requests, setRequests] = useState([])

  useEffect(() => {
    supabase.from('resource_requests').select('id, user_id, title, sport').eq('status', 'open').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setRequests((data || []).filter(r => r.user_id !== user?.id)))
  }, [user?.id])

  if (!requests.length) return null
  const shown = [...requests].sort((a, b) => sports.includes(b.sport) - sports.includes(a.sport)).slice(0, 3)
  return (
    <div className="cpc-card" style={{ padding: '1.25rem', marginBottom: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', marginBottom: '6px' }}>
        <h2 className="shelf-title">Coaches are looking for</h2>
        <Link className="text-link" to="/requests">See all requests</Link>
      </div>
      {shown.map(r => (
        <Link key={r.id} className="open-request" to={'/requests/' + r.id}><span>{r.title}</span><span className="tag">{r.sport}</span></Link>
      ))}
    </div>
  )
}
