import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '../context/AuthContext'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import { supabase } from '../lib/supabase'
import SellerCompleteness from '../components/SellerCompleteness'
import BuyerCompleteness from '../components/BuyerCompleteness'
import ReferralCard from '../components/ReferralCard'
import SiteNav from '../components/SiteNav'

export default function Dashboard() {
  const { profile } = useAuth()
  const unread = useUnreadMessages()
  const [listings, setListings] = useState(null)
  const isSeller = profile?.role === 'seller' || profile?.role === 'both'

  useEffect(() => {
    if (!isSeller) return
    supabase.from('listings').select('id, price, thumbnail_url, previews').eq('seller_id', profile.id).then(({ data, error }) => {
      if (error) console.error('Failed to load listings for dashboard:', error.message)
      else setListings(data)
    })
  }, [isSeller])

  const places = [
    { to: '/marketplace', title: 'Browse', text: 'Find a plan, drill or playbook for your next practice.' },
    { to: '/purchases', title: 'My Library', text: "Everything you've bought, ready to download again." },
    { to: '/seller', title: isSeller ? 'My Store' : 'Start Selling', text: isSeller ? 'Your listings, sales and public page.' : 'Get paid for the plans you already use.' },
    { to: '/messages', title: 'Messages', text: unread > 0 ? `${unread} new ${unread === 1 ? 'message' : 'messages'} waiting.` : 'Talk with buyers and other coaches.', badge: unread },
    { to: '/saved', title: 'Saved', text: 'Resources you marked to come back to.' },
    { to: '/requests', title: 'Requests', text: 'Ask for what you need, or answer another coach.' },
  ]

  return (
    <div className="page-body cream-page">
      <Helmet><title>Dashboard | Coaches Pay Coaches</title></Helmet>
      <SiteNav active="dashboard" />

      <div className="dash-header">
        <h1>Welcome, <em>{profile?.full_name?.split(' ')[0] || 'Coach'}</em></h1>
        <p>New here? <a href="/onboarding-guide.pdf" target="_blank" rel="noopener">Open the Getting Started Guide</a>.</p>
      </div>

      <div className="dash-body">
        {isSeller ? listings && <SellerCompleteness profile={profile} listings={listings} /> : <BuyerCompleteness profile={profile} />}
        <nav className="places" aria-label="Your account">
          {places.map(p => (
            <Link key={p.to} to={p.to}>
              <strong>{p.title}{p.badge > 0 && <span className="places-badge">{p.badge > 9 ? '9+' : p.badge}</span>}</strong>
              <span>{p.text}</span>
            </Link>
          ))}
        </nav>
        <ReferralCard profile={profile} />
      </div>
    </div>
  )
}
