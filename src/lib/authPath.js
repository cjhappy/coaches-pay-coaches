// Where to send someone who has to log in or sign up first. They come back
// to `next` afterwards, which is the page they're on unless told otherwise.
export function authPath({ signup = false, sell = false, next } = {}) {
  const params = new URLSearchParams()
  if (signup || sell) params.set('mode', 'signup')
  if (sell) params.set('sell', '1')
  const back = next || window.location.pathname + window.location.search
  if (back !== '/' && !back.startsWith('/auth')) params.set('next', back)
  const query = params.toString()
  return '/auth' + (query ? '?' + query : '')
}

// Only ever a page on this site, never a link to somewhere else
export function getNext(fallback = '/dashboard') {
  const next = new URLSearchParams(window.location.search).get('next')
  return next && /^\/[a-z][\x21-\x7e]*$/i.test(next) && !next.startsWith('/auth') ? next : fallback
}
