import { Link, useLocation } from 'react-router-dom'
import Avatar from './Avatar'
import { coachPath } from '../lib/handle'

const ICONS = {
  dashboard: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  seller: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5',
  purchases: 'M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 14',
  saved: 'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z',
  messages: 'M3 6h18v13H3zM3 7l9 7 9-7',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  admin: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4',
  out: 'M10 4H4v16h6M20 12H9m7-4l4 4-4 4',
}
const Icon = ({ name }) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>

// What's behind your photo: who you are and every place that's yours, in one
// small block. The same on a computer and in the phone menu.
export default function AccountPanel({ profile, unread, onClose, onSignOut }) {
  const { pathname } = useLocation()
  const sells = profile?.role === 'seller' || profile?.role === 'both'
  const places = [
    ['dashboard', 'Dashboard', '/dashboard'],
    profile && ['seller', sells ? 'My Store' : 'Start Selling', '/seller'],
    ['purchases', 'My Library', '/purchases'],
    ['messages', 'Messages', '/messages'],
    ['saved', 'Saved', '/saved'],
    ['settings', 'Settings', '/settings'],
  ].filter(Boolean)
  return (
    <>
      <Link className="panel-who" to={profile ? (sells ? coachPath(profile) : '/settings') : '/dashboard'} onClick={onClose}>
        <Avatar url={profile?.avatar_url} name={profile?.full_name} size={54} radius={999} />
        <span><strong>{profile?.full_name || 'Your account'}</strong><span>{sells ? 'See my page' : 'Edit my account'}</span></span>
      </Link>
      <div className="panel-tiles">
        {places.map(([icon, label, to]) => (
          <Link key={to} to={to} onClick={onClose} aria-current={pathname === to ? 'page' : undefined}>
            <Icon name={icon} />{label}
            {icon === 'messages' && unread > 0 && <b>{unread > 9 ? '9+' : unread}<span className="sr-only"> new</span></b>}
          </Link>
        ))}
      </div>
      <div className="panel-end">
        {profile?.is_admin && <Link to="/admin" onClick={onClose} aria-current={pathname === '/admin' ? 'page' : undefined}><Icon name="admin" />Admin</Link>}
        <button type="button" onClick={onSignOut}><Icon name="out" />Sign Out</button>
      </div>
    </>
  )
}
