import { useState, useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { getBundles, money } from '../lib/bundles'
import { useAuth } from '../context/AuthContext'
import SiteNav from '../components/SiteNav'
import BuyPanel from '../components/BuyPanel'
import Avatar from '../components/Avatar'
import ErrorState from '../components/ErrorState'
import { ListingPlaceholder } from '../components/BrandMarks'

export default function BundleDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const [params] = useSearchParams()
  const [bundle, setBundle] = useState(undefined) // null means it doesn't exist
  const [failed, setFailed] = useState(false)

  function load() {
    setFailed(false)
    setBundle(undefined)
    getBundles({ id }).then(rows => setBundle(rows[0] || null)).catch(() => setFailed(true))
  }
  useEffect(load, [id])

  return (
    <div className="page-body cream-page">
      <Helmet><title>{(bundle?.title || 'Bundle') + ' — Coaches Pay Coaches'}</title></Helmet>
      <SiteNav active="marketplace" />
      <div style={{ padding: '2.5rem 5%', maxWidth: '1000px', margin: '0 auto' }}>
        {failed ? <ErrorState message="We couldn't load this bundle right now." onRetry={load} />
          : bundle === undefined ? <p className="muted">Loading...</p>
          : !bundle ? <p>This bundle is no longer available. <Link className="text-link" to="/marketplace">Browse everything</Link>.</p>
          : (
            <div className="listing-detail-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '2rem', alignItems: 'start' }}>
              <div>
                <h1 className="bundle-title">{bundle.title}</h1>
                <Link className="bundle-seller" to={'/coach/' + bundle.seller_id}>
                  <Avatar url={bundle.seller?.avatar_url} name={bundle.seller?.full_name} size={32} radius={8} /> {bundle.seller?.full_name}
                </Link>
                {bundle.description && <p className="request-details" style={{ marginBottom: '1.75rem' }}>{bundle.description}</p>}
                <h2 className="shelf-title" style={{ marginBottom: '12px' }}>{bundle.items.length} resources included</h2>
                <div style={{ display: 'grid', gap: '10px' }}>
                  {bundle.items.map(l => (
                    <Link key={l.id} className="bundle-item" to={'/listing/' + l.id}>
                      {l.thumbnail_url ? <img src={l.thumbnail_url} alt="" loading="lazy" /> : <ListingPlaceholder height={64} style={{ width: '64px' }} />}
                      <span><strong>{l.title}</strong><small className="muted">{l.sport}, {l.category}</small></span>
                      <span className="muted">{Number(l.price) === 0 ? 'Free' : money(l.price)}</span>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="cpc-card" style={{ padding: '1.75rem' }}>
                <div style={{ fontWeight: 800, fontSize: '2.2rem', color: 'var(--navy)' }}>{money(bundle.price)}</div>
                {bundle.saves > 0 && <p style={{ color: 'var(--navy)', marginBottom: '1.25rem' }}><s className="muted">{money(bundle.separately)}</s> <strong>Save {money(bundle.saves)}</strong></p>}
                {user?.id === bundle.seller_id ? <p className="own-note">This is your bundle.</p>
                  : bundle.forSale ? <BuyPanel bundle={bundle} initialError={params.get('cancelled') === 'true' ? 'Checkout was cancelled. No charge was made.' : null} />
                  : <p className="own-note">This bundle isn't available right now.</p>}
              </div>
            </div>
          )}
      </div>
    </div>
  )
}
