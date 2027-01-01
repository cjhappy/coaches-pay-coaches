import { Link } from 'react-router-dom'
import TextSize from './TextSize'
import { useAuth } from '../context/AuthContext'

export default function SiteFooter() {
  const { profile } = useAuth()

  return (
    <footer className="site-footer" aria-label="Site">
      <span className="site-footer-brand">
        <img src="/cpc-badge.svg" alt="" className="site-footer-badge" />
        <span className="site-footer-copy">© {new Date().getFullYear()} Coaches Pay Coaches</span>
      </span>
      <span className="site-footer-links">
        <a href="/onboarding-guide.pdf" target="_blank" rel="noopener">Getting Started Guide</a>
        <Link to={'/about'}>About</Link>
        <Link to={'/founding'}>Founding Coaches</Link>
        <Link to={'/requests'}>Requests</Link>
        <Link to={'/find-order'}>Lost Your Download?</Link>
        <Link to={'/terms'}>Terms</Link>
        <Link to={'/privacy'}>Privacy</Link>
        <Link to={'/refunds'}>Refunds</Link>
        {profile && <Link to={'/settings'}>Account Settings</Link>}
        {profile?.is_admin && <Link to={'/admin'} className="site-footer-admin">Admin</Link>}
      </span>
      <TextSize />
    </footer>
  )
}
