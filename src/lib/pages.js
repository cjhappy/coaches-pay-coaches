import { lazy } from 'react'

// Each page's code is downloaded when it's first needed
const loaders = {
  Dashboard: () => import('../pages/Dashboard'),
  SellerDashboard: () => import('../pages/SellerDashboard'),
  Marketplace: () => import('../pages/Marketplace'),
  ListingDetail: () => import('../pages/ListingDetail'),
  Purchases: () => import('../pages/Purchases'),
  CheckoutSuccess: () => import('../pages/CheckoutSuccess'),
  FindOrder: () => import('../pages/FindOrder'),
  CoachProfile: () => import('../pages/CoachProfile'),
  HandlePage: () => import('../pages/HandlePage'),
  Coaches: () => import('../pages/Coaches'),
  ResetPassword: () => import('../pages/ResetPassword'),
  Admin: () => import('../pages/Admin'),
  Terms: () => import('../pages/Terms'),
  Privacy: () => import('../pages/Privacy'),
  Messages: () => import('../pages/Messages'),
  Feed: () => import('../pages/Feed'),
  RefundPolicy: () => import('../pages/Refunds'),
  AccountSettings: () => import('../pages/AccountSettings'),
  SportPage: () => import('../pages/SportPage'),
  BundleDetail: () => import('../pages/BundleDetail'),
  Requests: () => import('../pages/Requests'),
  Saved: () => import('../pages/Saved'),
  Founding: () => import('../pages/Founding'),
  About: () => import('../pages/About'),
  Welcome: () => import('../pages/Welcome'),
}

// After the site is updated, a tab that was already open asks for files that
// are gone. Loading the page again gets the new ones. Only tried once, so a
// real outage shows the error page instead of reloading forever.
function orReload(err) {
  let last = 0
  try {
    last = Number(sessionStorage.getItem('cpc_reloaded'))
    sessionStorage.setItem('cpc_reloaded', Date.now())
  } catch { throw err /* can't tell if it was tried */ }
  if (Date.now() - last < 20000) throw err
  window.location.reload()
  return new Promise(() => {})
}
export const Pages = Object.fromEntries(Object.entries(loaders).map(([name, load]) => [name, lazy(() => load().catch(orReload))]))

// Once a page has settled, quietly fetches the ones people usually open next,
// so clicking them doesn't wait on a download
export function warmUp(loggedIn) {
  if (navigator.connection?.saveData) return
  const next = ['Marketplace', 'ListingDetail', 'CoachProfile', 'Coaches', 'SportPage', 'Requests', 'Feed', 'HandlePage',
    ...(loggedIn ? ['Dashboard', 'SellerDashboard', 'Purchases', 'Messages', 'AccountSettings', 'Saved'] : [])]
  const start = () => next.reduce((before, name) => before.then(() => loaders[name]().catch(() => {})), Promise.resolve())
  setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 4000 }) : start()), 2500)
}
