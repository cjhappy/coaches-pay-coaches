export default function StarRating({ rating, size = 18, interactive = false, onRate }) {
  const color = star => star <= rating ? '#d97f06' : 'rgba(13,50,71,.2)'
  if (!interactive) return (
    <div role="img" aria-label={`${rating} out of 5 stars`} style={{ display: 'flex', gap: '2px' }}>
      {[1, 2, 3, 4, 5].map(star => <span key={star} aria-hidden="true" style={{ fontSize: size, color: color(star) }}>★</span>)}
    </div>
  )
  return (
    <div role="group" aria-label="Your rating" style={{ display: 'flex' }}>
      {[1, 2, 3, 4, 5].map(star => (
        <button key={star} type="button" aria-pressed={star === rating} aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`} onClick={() => onRate?.(star)}
          style={{ background: 'none', border: 0, padding: '4px 6px', fontSize: size, lineHeight: 1.2, cursor: 'pointer', color: color(star) }}>★</button>
      ))}
    </div>
  )
}
