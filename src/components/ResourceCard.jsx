import { Link } from 'react-router-dom'
import Avatar from './Avatar'
import { ListingPlaceholder } from './BrandMarks'
import { ListingBadges, BuyerCount } from './ListingBadges'

export const CARD_FIELDS = 'id, title, sport, category, price, thumbnail_url, seller_id, created_at, profiles(full_name, avatar_url, verified)'

export default function ResourceCard({ listing: l }) {
  return (
    <Link to={`/listing/${l.id}`} className="cpc-card" style={{ position: 'relative', padding: '1.25rem', display: 'flex', flexDirection: 'column', textDecoration: 'none', color: 'var(--navy)' }}>
      <ListingBadges listing={l} style={{ position: 'absolute', top: '1.75rem', left: '1.75rem' }} />
      {l.thumbnail_url ? (
        <img src={l.thumbnail_url} alt="" style={{ width: '100%', height: '170px', objectFit: 'cover', borderRadius: '8px', marginBottom: '1rem' }} loading="lazy" decoding="async" />
      ) : (
        <ListingPlaceholder height={170} style={{ marginBottom: '1rem' }} />
      )}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
        <span className="tag">{l.sport}</span>
        <span className="tag">{l.category}</span>
      </div>
      <div style={{ flex: 1, marginBottom: '1rem' }}>
        <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1.05rem', textTransform: 'uppercase', lineHeight: 1.2 }}>{l.title}</div>
        <BuyerCount listing={l} style={{ marginTop: '6px' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, fontSize: '.85rem', fontWeight: 600 }}>
          <Avatar url={l.profiles?.avatar_url} name={l.profiles?.full_name} size={32} radius={8} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.profiles?.full_name}{l.profiles?.verified && ' ✓'}</span>
        </span>
        <span style={{ background: 'var(--yellow)', padding: '1px 8px', borderRadius: '4px', fontFamily: 'var(--font-sub)', fontWeight: 800, fontSize: '1.05rem', flexShrink: 0 }}>
          {l.price === 0 ? 'FREE' : '$' + Number(l.price).toFixed(2)}
        </span>
      </div>
    </Link>
  )
}
