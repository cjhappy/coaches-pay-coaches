export default function Avatar({ url, name, size = 60, radius = 14 }) {
  const initials = name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'
  if (url) {
    return (
      <img
        src={url}
        alt="" // the name is always written beside it
        style={{ width: size, height: size, borderRadius: radius, objectFit: 'cover', flexShrink: 0 }}
      />
    )
  }
  return (
    <div aria-hidden="true" style={{
      width: size, height: size, borderRadius: radius,
      background: 'var(--navy)', border: '1.5px solid var(--yellow)', display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      fontFamily: 'var(--font-sub)', fontWeight: 900,
      fontSize: size * 0.3, color: 'var(--yellow)', flexShrink: 0
    }}>
      {initials}
    </div>
  )
}