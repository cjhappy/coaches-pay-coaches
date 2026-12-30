const SITE = 'coachespaycoaches.org'

export const HANDLE_MAX = 30
// Turns whatever someone types into something the database accepts, while
// still letting them type a dash before the next word
export const cleanHandle = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\s_.]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, HANDLE_MAX)

// A coach's short address if they've picked one
export const coachPath = coach => coach?.handle ? '/' + coach.handle : '/coach/' + coach?.id
export const coachUrl = coach => 'https://' + SITE + coachPath(coach)
export const handleLabel = handle => SITE + '/' + handle

// Links coaches type in themselves. "instagram.com/me" gets its https, and
// anything that isn't a normal web address is dropped.
export function webLink(text) {
  const value = (text || '').trim()
  if (!value) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value) ? value : 'https://' + value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}
