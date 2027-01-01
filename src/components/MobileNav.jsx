import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import { authPath } from '../lib/authPath'

export default function MobileNav() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const unreadCount = useUnreadMessages()

  const active = (path) => location.pathname.startsWith(path)

  return (
    <div style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      height: '64px',
      background: '#0D3247',
      borderTop: '2px solid #0D3247',
      boxShadow: '0 -2px 12px rgba(13,50,71,0.15)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-around',
      zIndex: 999,
      paddingBottom: 'env(safe-area-inset-bottom)'
    }} className="mobile-bottom-nav">
      <NavItem label="Feed" onClick={() => navigate('/feed')} active={active('/feed')} />
      <NavItem label="Browse" onClick={() => navigate('/marketplace')} active={active('/marketplace') || active('/listing') || active('/resources') || active('/bundle')} />
      <NavItem label="Coaches" onClick={() => navigate('/coaches')} active={active('/coaches') || active('/coach')} />
      {user && <NavItem label="Messages" onClick={() => navigate('/messages')} active={active('/messages')} badge={unreadCount} />}
      {user && (profile?.role === 'seller' || profile?.role === 'both') && (
        <NavItem label="Store" onClick={() => navigate('/seller')} active={active('/seller')} />
      )}
      {user && (profile?.role === 'buyer' || profile?.role === 'both') && (
        <NavItem label="Library" onClick={() => navigate('/purchases')} active={active('/purchases')} />
      )}
      {!user && (
        <NavItem label="Sign In" onClick={() => navigate(authPath())} active={active('/auth')} />
      )}
    </div>
  )
}

const ICONS = {
  'Feed': 'M4 5h16v11H9l-5 4z',
  'Browse': 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  'Coaches': 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-7 8-7s8 3 8 7',
  'Messages': 'M3 6h18v13H3zM3 7l9 7 9-7',
  'Store': 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5',
  'Library': 'M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 14',
  'Sign In': 'M14 4h6v16h-6M4 12h11m-4-4l4 4-4 4',
}

function NavItem({ label, onClick, active, badge }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      style={{
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '2px',
        padding: '2px 0',
        minWidth: 0,
        position: 'relative',
        flex: 1
      }}
    >
      <div style={{
        width: '28px',
        height: '3px',
        borderRadius: '2px',
        background: active ? '#FDFB54' : 'transparent',
        marginBottom: '1px',
        transition: 'background .2s'
      }} />
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={active ? '#FDFB54' : '#9fb2bd'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[label]} /></svg>
      <span style={{
        fontSize: '10.5px',
        fontFamily: "'Archivo Condensed', sans-serif",
        fontWeight: active ? 800 : 600,
        textTransform: 'uppercase',
        letterSpacing: '.02em',
        color: active ? '#FDFB54' : '#9fb2bd',
        transition: 'color .2s'
      }}>{label}</span>
      {badge > 0 && (
        <span style={{
          position: 'absolute',
          top: '4px',
          right: 'calc(50% - 20px)',
          background: '#FDFB54',
          color: '#0D3247',
          fontSize: '9px',
          fontWeight: 900,
          borderRadius: '100px',
          padding: '1px 5px',
          lineHeight: 1.4
        }}>{badge > 9 ? '9+' : badge}</span>
      )}
    </button>
  )
}