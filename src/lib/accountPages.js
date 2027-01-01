// Every page that's yours, once. The menu behind your photo and the tabs
// across the top of these pages both read this list, so they always match.
export function accountPages(profile) {
  const sells = profile?.role === 'seller' || profile?.role === 'both'
  return [
    { key: 'dashboard', label: 'Dashboard', to: '/dashboard' },
    profile && { key: 'seller', label: sells ? 'My Store' : 'Start Selling', to: '/seller' },
    { key: 'purchases', label: 'My Library', to: '/purchases' },
    { key: 'messages', label: 'Messages', to: '/messages' },
    { key: 'settings', label: 'Settings', to: '/settings' },
    profile?.is_admin && { key: 'admin', label: 'Admin', to: '/admin' },
  ].filter(Boolean)
}
