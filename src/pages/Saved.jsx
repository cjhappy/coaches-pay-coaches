import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { noteSaved } from '../lib/savedListings'
import { Helmet } from 'react-helmet-async'
import LibraryTabs from '../components/LibraryTabs'
import SiteNav from '../components/SiteNav'
import ResourceCard from '../components/ResourceCard'
import ErrorState from '../components/ErrorState'

export default function Saved() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [saved, setSaved] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const [removingId, setRemovingId] = useState(null)

  useEffect(() => { fetchSaved() }, [])

  async function fetchSaved() {
    setFetchError(false)
    setLoading(true)
    const { data, error } = await supabase
      .from('saved_listings')
      .select('id, listing_id, listings(id, title, sport, category, price, thumbnail_url, seller_id, profiles(full_name))')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) { setFetchError(true); setLoading(false); return }
    setSaved((data || []).filter(s => s.listings))
    setLoading(false)
  }

  async function handleRemove(savedId) {
    const listingId = saved.find(s => s.id === savedId)?.listing_id
    setRemovingId(savedId)
    const { error } = await supabase.from('saved_listings').delete().eq('id', savedId)
    if (error) { console.error('Could not remove saved listing:', error.message); setRemovingId(null); return }
    noteSaved(listingId, false)
    setSaved(prev => prev.filter(s => s.id !== savedId))
    setRemovingId(null)
  }

  return (
    <div className="page-body cream-page">
      <Helmet>
        <title>Saved | Coaches Pay Coaches</title>
      </Helmet>
      <SiteNav active="saved" />

      <div className="dash-header">
        <h1>My <em>Library</em></h1>
        <p>What you've bought and what you've saved for later.</p>
      </div>

      <div className="dash-body">
        <LibraryTabs on="saved" />
        {loading ? (
          <p className="muted">Loading...</p>
        ) : fetchError ? (
          <ErrorState message="We couldn't load your saved listings right now." onRetry={fetchSaved} />
        ) : saved.length === 0 ? (
          <div className="cpc-card" style={{ padding: '3rem', textAlign: 'center' }}>
            <p className="muted" style={{ marginBottom: '1.5rem', fontSize: '1.05rem' }}>Nothing saved yet. Tap the bookmark on any resource to keep it here.</p>
            <button className="btn btn-green" onClick={() => navigate('/marketplace')}>Browse Resources</button>
          </div>
        ) : (
          <div className="rgrid">
            {saved.map(item => (
              <div key={item.id} className="saved-item">
                <ResourceCard listing={item.listings} />
                <button type="button" className="link-button" onClick={() => handleRemove(item.id)} disabled={removingId === item.id}>{removingId === item.id ? 'Removing...' : 'Remove'}</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
