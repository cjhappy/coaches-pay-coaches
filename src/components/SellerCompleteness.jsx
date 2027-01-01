import { useNavigate } from 'react-router-dom'
import SetupCard from './SetupCard'

// The steps to a store that's ready to sell, in the order that gets someone
// there fastest. My Store passes its own actions; elsewhere they link to it.
export default function SellerCompleteness({ profile, listings, onConnectStripe, onPage, onNewListing }) {
  const navigate = useNavigate()
  const page = onPage || (() => navigate('/seller?tab=page'))
  const list = onNewListing || (() => navigate('/seller?new=1'))
  const mine = onNewListing ? () => document.getElementById('your-listings')?.scrollIntoView({ behavior: 'smooth' }) : () => navigate('/seller')
  const sellsPaid = !listings?.length || listings.some(l => l.price !== 0) // free listings don't need Stripe

  return (
    <SetupCard title="Store setup" steps={[
      { label: 'Say what you coach', done: !!profile?.main_sport, cta: 'Set Up', go: () => navigate('/welcome') },
      { label: 'Post your first resource', done: listings?.length > 0, cta: 'New Listing', go: list },
      ...(sellsPaid ? [{ label: 'Connect your bank so you can get paid', done: !!profile?.stripe_charges_enabled && !!profile?.stripe_payouts_enabled, cta: profile?.stripe_account_id ? 'Finish Setup' : 'Connect My Bank', go: onConnectStripe || (() => navigate('/seller')) }] : []),
      { label: 'Add a profile photo', done: !!profile?.avatar_url, cta: 'Add Photo', go: page },
      { label: 'Write a short bio', done: !!profile?.bio?.trim(), cta: 'Write Bio', go: page },
      { label: 'Give a listing a cover image', done: !!listings?.some(l => l.thumbnail_url), cta: 'My Listings', go: mine },
      { label: 'Show a preview on a listing', done: !!listings?.some(l => l.previews?.length), cta: 'My Listings', go: mine },
      { label: 'Pick your page address', done: !!profile?.handle, cta: 'Pick Address', go: page },
    ]} />
  )
}
