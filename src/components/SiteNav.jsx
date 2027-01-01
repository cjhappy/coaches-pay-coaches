import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import AccountPanel from './AccountPanel'
import TextSize from './TextSize'
import Avatar from './Avatar'
import NotificationBell from './NotificationBell'
import { authPath } from '../lib/authPath'

const PAGES = [
  { label: 'Browse', path: '/marketplace', key: 'marketplace' },
  { label: 'Coaches', path: '/coaches', key: 'coaches' },
  { label: 'Requests', path: '/requests', key: 'requests' },
  { label: 'Feed', path: '/feed', key: 'feed' },
]

export function NavSearch({ onSearch }) {
  const [term, setTerm] = useState('')
  function handleSubmit(e) {
    e.preventDefault()
    if (term.trim()) onSearch(term.trim())
  }
  return (
    <form className="nav-search" role="search" aria-label="Whole site" onSubmit={handleSubmit}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
      </svg>
      <input type="search" aria-label="Search resources" placeholder="Search" value={term} onChange={e => setTerm(e.target.value)} />
    </form>
  )
}

export default function SiteNav({ active }) {
  const navigate = useNavigate()
  const { user, profile, signOut } = useAuth()
  const { pathname } = useLocation()
  const unreadCount = useUnreadMessages()
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  // Escape closes an open menu and goes back to the button that opened it
  useEffect(() => {
    if (!menuOpen && !accountOpen) return
    const close = e => {
      if (e.key !== 'Escape') return
      document.querySelector(accountOpen ? '.nav-avatar' : '.hamburger-btn')?.focus()
      setMenuOpen(false)
      setAccountOpen(false)
    }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [menuOpen, accountOpen])

  async function handleSignOut() {
    setMenuOpen(false)
    setAccountOpen(false)
    await signOut()
    navigate('/auth')
  }

  function go(path) {
    setMenuOpen(false)
    setAccountOpen(false)
    navigate(path)
  }

  const search = term => go('/marketplace?search=' + encodeURIComponent(term))
  const isSeller = profile?.role === 'seller' || profile?.role === 'both'
  // These pages have their own, bigger search box
  const showSearch = active !== 'marketplace' && active !== 'home' && pathname !== '/coaches'

  return (
    <nav className="cpc-nav" aria-label="Main">
      <Link className="cpc-logo" to="/" onClick={() => setMenuOpen(false)}>
        <img src="/cpc-logo-wide.svg" alt="Coaches Pay Coaches home" />
      </Link>

      {/* Desktop */}
      <ul className="nav-links nav-pages">
        {PAGES.map(p => (
          <li key={p.key}><Link to={p.path} className={active === p.key ? 'active' : ''} aria-current={active === p.key ? 'page' : undefined}>{p.label}</Link></li>
        ))}
      </ul>

      <div className="nav-middle">{showSearch && <NavSearch onSearch={search} />}</div>

      <ul className="nav-links nav-account">
        {user ? (
          <li style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {profile && (isSeller
              ? <Link className="nav-cta" to="/seller">Sell a Resource</Link>
              : <Link className="nav-cta" to="/purchases">My Library</Link>)}
            <NotificationBell />
            <div style={{ position: 'relative' }}>
            <button type="button" className="nav-avatar" aria-expanded={accountOpen} onClick={() => setAccountOpen(v => !v)}>
              <span className="sr-only">Account menu{unreadCount > 0 && `, ${unreadCount} unread`}</span>
              <Avatar url={profile?.avatar_url} name={profile?.full_name} size={38} radius={10} />
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="var(--navy)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: accountOpen ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}><path d="M2 4l4 4 4-4" /></svg>
              {unreadCount > 0 && (
                <span style={{ position: 'absolute', top: '-2px', right: '-2px', width: '9px', height: '9px', borderRadius: '50%', background: '#b91c1c', border: '2px solid var(--cream)' }} />
              )}
            </button>
            {accountOpen && (
              <>
                <div className="account-menu-backdrop" onClick={() => setAccountOpen(false)} />
                <div className="account-menu">
                  <AccountPanel profile={profile} unread={unreadCount} onClose={() => setAccountOpen(false)} onSignOut={handleSignOut} />
                </div>
              </>
            )}
            </div>
          </li>
        ) : (
          <>
            <li><Link to={authPath()}>Log In</Link></li>
            <li><Link className="nav-cta" to={authPath({ signup: true })}>Sign Up</Link></li>
          </>
        )}
      </ul>

      {/* Mobile / narrow window: hamburger with everything grouped */}
      <button type="button" className="hamburger-btn" onClick={() => setMenuOpen(v => !v)} aria-label="Menu" aria-expanded={menuOpen}>
        <span style={menuOpen ? { transform: 'translateY(7px) rotate(45deg)' } : undefined} />
        <span style={menuOpen ? { opacity: 0 } : undefined} />
        <span style={menuOpen ? { transform: 'translateY(-7px) rotate(-45deg)' } : undefined} />
      </button>

      {menuOpen && (
        <>
          <div className="mobile-menu-backdrop" onClick={() => setMenuOpen(false)} />
          <div className="mobile-menu">
            {user ? <AccountPanel profile={profile} unread={unreadCount} onClose={() => setMenuOpen(false)} onSignOut={handleSignOut} /> : (
              <div className="panel-main">
                <Link className="panel-join" to={authPath({ signup: true })} onClick={() => setMenuOpen(false)}>Sign Up Free</Link>
                <Link to={authPath()} onClick={() => setMenuOpen(false)}>Log In</Link>
              </div>
            )}
            <div className="panel-pages" role="group" aria-label="Look around">
              {PAGES.map(p => (
                <Link key={p.key} to={p.path} aria-current={active === p.key ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{p.label}</Link>
              ))}
            </div>
            {showSearch && <NavSearch onSearch={search} />}
            <TextSize />
          </div>
        </>
      )}
    </nav>
  )
}
