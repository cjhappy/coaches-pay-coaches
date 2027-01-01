import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useAuth } from '../context/AuthContext'
import { useUnreadMessages } from '../hooks/useUnreadMessages'
import { supabase } from '../lib/supabase'
import SellerCompleteness from '../components/SellerCompleteness'
import BuyerCompleteness from '../components/BuyerCompleteness'
import ReferralCard from '../components/ReferralCard'
import { useListings } from '../lib/listings'
import OpenRequests from '../components/OpenRequests'
import ResourceCard from '../components/ResourceCard'
import SiteNav from '../components/SiteNav'

export default function Dashboard() {
  const { profile } = useAuth()
  const unread = useUnreadMessages()
  const { listings: all } = useListings()
  const [listings, setListings] = useState(null)
  const [bought, setBought] = useState(null)
  const [sold, setSold] = useState(null)
  const isSeller = profile?.role === 'seller' || profile?.role === 'both'

  useEffect(() => {
    if (!isSeller) return
    supabase.from('listings').select('id, sport, price, thumbnail_url, previews').eq('seller_id', profile.id).then(({ data, error }) => {
      if (error) console.error('Failed to load listings for dashboard:', error.message)
      else setListings(data)
    })
  }, [isSeller])

  // The latest order on each side: what they bought, and what they sold
  useEffect(() => {
    if (!profile?.id) return
    const latest = column => supabase.from('purchases').select('id, created_at, amount_seller, listing_title, listings(title)', { count: 'exact' })
      .eq(column, profile.id).eq('status', 'completed').order('created_at', { ascending: false }).limit(1)
      .then(({ data, count, error }) => error ? null : { count: count ?? data.length, last: data[0] })
    latest('buyer_id').then(setBought)
    if (isSeller) latest('seller_id').then(setSold)
  }, [profile?.id, isSeller])

  const nameOf = order => order.listings?.title || order.listing_title || 'A resource'
  const day = order => new Date(order.created_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
  const newest = (all || []).filter(l => l.seller_id !== profile?.id).slice(0, 4)

  const news = [
    { to: '/messages', title: 'Messages', lead: unread > 0 ? `${unread} new` : 'All caught up', text: unread > 0 ? 'Someone is waiting to hear from you.' : 'New messages from coaches show up here.', hot: unread > 0 },
    isSeller && (sold?.last
      ? { to: '/seller?tab=sales', title: 'Latest sale', lead: `+$${Number(sold.last.amount_seller || 0).toFixed(2)}`, text: `${nameOf(sold.last)}, ${day(sold.last)}` }
      : { to: '/seller', title: 'My Store', lead: listings ? `${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}` : 'Open', text: 'Your first sale will show up here.' }),
    bought?.last
      ? { to: '/purchases', title: 'My Library', lead: nameOf(bought.last), text: `Bought ${day(bought.last)}. Open to download.`, name: true }
      : { to: '/purchases', title: 'My Library', lead: 'Empty for now', text: 'What you buy stays here, ready to download again.' },
    !isSeller && { to: '/requests', title: 'Requests', lead: 'Need something?', text: 'Say what it is, and any coach can answer.' },
  ].filter(Boolean)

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
        <h2 className="shelf-title">What's new for you</h2>
        <div className="places">
          {news.map(n => (
            <Link key={n.title} to={n.to} className={n.hot ? 'hot' : undefined}>
              <span>{n.title}</span>
              <strong className={n.name ? 'name' : undefined}>{n.lead}</strong>
              <span>{n.text}</span>
            </Link>
          ))}
        </div>
        {isSeller && listings?.length > 0 && <OpenRequests sports={listings.map(l => l.sport)} />}
        {newest.length > 0 && (
          <section className="dash-newest">
            <div><h2 className="shelf-title">New from other coaches</h2><Link className="text-link" to="/marketplace">See all</Link></div>
            <div className="rgrid">{newest.map(l => <ResourceCard key={l.id} listing={l} />)}</div>
          </section>
        )}
        <ReferralCard profile={profile} />
      </div>
    </div>
  )
}
