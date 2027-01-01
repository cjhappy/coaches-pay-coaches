import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import { authPath } from '../lib/authPath'

const ICONS = {
  'Feed': 'M4 5h16v14H4zM8 9h8M8 12h8M8 15h5',
  'Browse': 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  'Coaches': 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-7 8-7s8 3 8 7',
  'Messages': 'M3 6h18v13H3zM3 7l9 7 9-7',
  'Store': 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5',
  'Library': 'M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 14',
  'Requests': 'M4 5h16v12h-7l-4 4v-4H4zM9.5 9.5a2.5 2.5 0 113.2 2.4c-.5.2-.7.6-.7 1.1M12 15v.01',
  'Log In': 'M14 4h6v16h-6M4 12h11m-4-4l4 4-4 4',
}

// The bar at the bottom of a phone. Five at most, so each is easy to read and
// tap. Everything else is in the menu at the top.
export default function MobileNav() {
  const { user, profile } = useAuth()
  const { pathname } = useLocation()
  const unread = useUnreadMessages()
  const on = (...paths) => paths.some(p => pathname === p || pathname.startsWith(p + '/'))
  const sells = profile?.role === 'seller' || profile?.role === 'both'
  const buys = profile?.role === 'buyer' || profile?.role === 'both'

  const items = [
    ['Browse', '/marketplace', on('/marketplace', '/listing', '/resources', '/bundle')],
    (!user || !(sells && buys)) && ['Coaches', '/coaches', on('/coaches', '/coach')],
    !user && ['Requests', '/requests', on('/requests')],
    ['Feed', '/feed', on('/feed')],
    user && ['Messages', '/messages', on('/messages')],
    user && sells && ['Store', '/seller', on('/seller')],
    user && buys && ['Library', '/purchases', on('/purchases')],
    !user && ['Log In', authPath(), on('/auth')],
  ].filter(Boolean)

  return (
    <nav className="mobile-bottom-nav" aria-label="Quick links">
      {items.map(([label, to, active]) => (
        <Link key={label} to={to} aria-current={active ? 'page' : undefined}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[label]} /></svg>
          <span>{label}</span>
          {label === 'Messages' && unread > 0 && <b>{unread > 9 ? '9+' : unread}<span className="sr-only"> unread</span></b>}
        </Link>
      ))}
    </nav>
  )
}
