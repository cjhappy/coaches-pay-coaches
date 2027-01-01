const PATHS = {
  dashboard: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  seller: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5',
  purchases: 'M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 14',
  messages: 'M3 6h18v13H3zM3 7l9 7 9-7',
  alerts: 'M18 9a6 6 0 00-12 0c0 6-2.500 8-2.500 8h17S18 15 18 9M10 21h4',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  admin: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',
  out: 'M10 4H4v16h6M20 12H9m7-4l4 4-4 4',
}
export default function NavIcon({ name, size = 22 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
}

export const Count = ({ n }) => n > 0 ? <b className="nav-count">{n > 9 ? '9+' : n}<span className="sr-only"> new</span></b> : null
