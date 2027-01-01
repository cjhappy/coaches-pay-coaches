import { Link } from 'react-router-dom'
import Avatar from './Avatar'
import NavIcon, { Count } from './NavIcon'
import { accountPages } from '../lib/accountPages'
import { coachPath } from '../lib/handle'

// What's behind your photo: you, your pages, sign out. The same on a computer
// and in the phone menu.
export default function AccountPanel({ profile, active, unread, onClose, onSignOut }) {
  const sells = profile?.role === 'seller' || profile?.role === 'both'
  const here = active === 'saved' ? 'purchases' : active
  return (
    <div className="panel">
      <Link className="panel-who" to={profile ? (sells ? coachPath(profile) : '/settings') : '/dashboard'} onClick={onClose}>
        <Avatar url={profile?.avatar_url} name={profile?.full_name} size={46} radius={999} />
        <span><strong>{profile?.full_name || 'Your account'}</strong><small>{sells ? 'See my page' : 'Edit my account'}</small></span>
      </Link>
      {accountPages(profile).map(p => (
        <Link key={p.key} className="panel-row" to={p.to} onClick={onClose} aria-current={here === p.key ? 'page' : undefined}>
          <NavIcon name={p.key} /><span>{p.label}</span>{p.key === 'messages' && <Count n={unread} />}
        </Link>
      ))}
      <button type="button" className="panel-row panel-out" onClick={onSignOut}><NavIcon name="out" /><span>Sign Out</span></button>
    </div>
  )
}
