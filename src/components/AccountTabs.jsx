import { Link } from 'react-router-dom'
import { Count } from './NavIcon'
import { accountPages } from '../lib/accountPages'

// Across the top of your own pages on a computer, so each is one click from
// the others. A phone has the bar at the bottom for this.
export default function AccountTabs({ profile, active, unread }) {
  const here = active === 'saved' ? 'purchases' : active
  const pages = accountPages(profile)
  if (!profile || !pages.some(p => p.key === here)) return null
  return (
    <nav className="account-tabs" aria-label="My account">
      {pages.map(p => (
        <Link key={p.key} to={p.to} aria-current={here === p.key ? 'page' : undefined}>{p.label}{p.key === 'messages' && <Count n={unread} />}</Link>
      ))}
    </nav>
  )
}
