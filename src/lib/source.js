// Where someone came from: a tag on the link (?utm_source=instagram-reel), or
// the site that sent them. Kept for 30 days in their own browser, so a coach
// who taps an Instagram link today and signs up on Sunday still counts.
const KEY = 'cpc_source'
const KEEP_MS = 30 * 86400000
const SITES = [[/^(mail\.|outlook\.)/, 'email-app'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)(facebook\.com|fb\.(com|me))$/, 'facebook'], [/^(t\.co|x\.com|twitter\.com)$/, 'x'], [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'linkedin']]

export const cleanTag = text => String(text || '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)

export function readSource(search = window.location.search, referrer = document.referrer, here = window.location.hostname) {
  const params = new URLSearchParams(search)
  const tagged = cleanTag(params.get('utm_source'))
  if (tagged) return tagged
  if (params.get('ref')) return 'coach-referral'
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '')
    if (host === here.replace(/^www\./, '') || host.endsWith('stripe.com') || host.endsWith('supabase.co')) return null
    return SITES.find(([test]) => test.test(host))?.[1] || cleanTag(host) || null
  } catch { return null }
}

export function rememberSource(source) {
  if (!source) return
  try { localStorage.setItem(KEY, JSON.stringify({ source, at: Date.now() })) } catch { /* storage is off */ }
}
export function savedSource() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved && Date.now() - saved.at < KEEP_MS ? cleanTag(saved.source) || 'direct' : 'direct'
  } catch { return 'direct' }
}
