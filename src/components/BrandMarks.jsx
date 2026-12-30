// Artwork from the brand kit's hand-drawn set (public/marks).

// Shown wherever a listing has no image of its own
export function ListingPlaceholder({ height = 140, style }) {
  return (
    <div aria-hidden="true" style={{ width: '100%', height, borderRadius: '8px', background: 'var(--navy)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, ...style }}>
      <img src="/cpc-icon-play.svg" alt="" style={{ height: '74%', maxWidth: '80%' }} loading="lazy" />
    </div>
  )
}

// A drawing on a navy tile, for confirmation and empty screens
export function DrawnTile({ mark }) {
  return (
    <div aria-hidden="true" style={{ width: '84px', height: '84px', margin: '0 auto 1.25rem', borderRadius: '16px', background: 'var(--navy)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <img src={`/marks/${mark}.svg`} alt="" style={{ width: '58%', height: '58%', objectFit: 'contain' }} />
    </div>
  )
}
