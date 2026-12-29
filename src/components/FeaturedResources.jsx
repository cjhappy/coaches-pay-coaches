import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getReadySellerIds, buyableFilter } from '../lib/buyable'
import Avatar from './Avatar'

const COUNT = 6
const FIELDS = 'id, title, sport, category, price, thumbnail_url, seller_id, profiles(full_name, avatar_url, verified)'

// Best sellers first, topped up with the newest listings.
export default function FeaturedResources() {
  const navigate = useNavigate()
  const [listings, setListings] = useState([])

  useEffect(() => {
    async function load() {
      const filter = buyableFilter(await getReadySellerIds())
      const [{ data: ranked, error }, { data: newest }] = await Promise.all([
        supabase.rpc('best_selling_listings', { max_results: COUNT }),
        supabase.from('listings').select(FIELDS).or(filter).order('created_at', { ascending: false }).limit(COUNT * 2),
      ])
      if (error) console.error('Could not load best sellers:', error.message)

      const ids = (ranked || []).map(r => r.listing_id)
      let best = []
      if (ids.length) {
        const { data } = await supabase.from('listings').select(FIELDS).in('id', ids).or(filter)
        best = (data || []).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
      }
      const extra = (newest || []).filter(l => !best.some(b => b.id === l.id))
      setListings([...best, ...extra].slice(0, COUNT))
    }
    load().catch(err => console.error('Could not load featured resources:', err.message))
  }, [])

  if (listings.length === 0) return null

  return (
    <section className="cream-page" style={{ padding: '90px 5% 0' }}>
      <div className="section-label section-label-on-cream">Featured Resources</div>
      <h2 className="section-title">What coaches are <em className="underline-scribble">sharing</em></h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '16px', marginTop: '48px' }}>
        {listings.map(l => (
          <a key={l.id} href={`/listing/${l.id}`} className="cpc-card"
            onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); navigate(`/listing/${l.id}`) }}
            style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', textDecoration: 'none', color: 'var(--navy)' }}>
            {l.thumbnail_url ? (
              <img src={l.thumbnail_url} alt="" style={{ width: '100%', height: '170px', objectFit: 'cover', borderRadius: '8px', marginBottom: '1rem' }} loading="lazy" decoding="async" />
            ) : (
              <div aria-hidden="true" style={{ width: '100%', height: '170px', borderRadius: '8px', background: 'var(--cream-card)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', fontSize: '2.5rem' }}>📋</div>
            )}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <span className="tag">{l.sport}</span>
              <span className="tag">{l.category}</span>
            </div>
            <div style={{ flex: 1, fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.05rem', textTransform: 'uppercase', lineHeight: 1.2, marginBottom: '1rem' }}>{l.title}</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, fontSize: '.85rem', fontWeight: 600 }}>
                <Avatar url={l.profiles?.avatar_url} name={l.profiles?.full_name} size={32} radius={8} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.profiles?.full_name}{l.profiles?.verified && ' ✓'}</span>
              </span>
              <span style={{ background: 'var(--yellow)', padding: '1px 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.05rem', flexShrink: 0 }}>
                {l.price === 0 ? 'FREE' : '$' + Number(l.price).toFixed(2)}
              </span>
            </div>
          </a>
        ))}
      </div>
      <div style={{ textAlign: 'center', marginTop: '2rem' }}>
        <button className="btn btn-ghost-dark" onClick={() => navigate('/marketplace')}>See All Resources →</button>
      </div>
    </section>
  )
}
