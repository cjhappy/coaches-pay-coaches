// Small guesses that save a coach some typing. Everything here can be changed
// by hand before the listing is posted.

// "youth_motion-offense v2.pdf" -> "Youth motion offense v2". Names a phone or
// scanner made up say nothing, so those are left empty.
export function titleFromFile(name) {
  const text = (name || '').replace(/\.[^.]+$/, '').replace(/[_\-+.]+/g, ' ').replace(/\s*\(\d+\)\s*$/, '').replace(/\s+/g, ' ').trim()
  if (text.length < 4 || !/[a-z]{3}/i.test(text) || /^(img|image|dsc|scan|scanned|document|doc|untitled|photos?|file|screenshot|screen shot|new|copy of)\b[\s\d:apm]*/i.test(text)) return ''
  return (text[0].toUpperCase() + text.slice(1)).slice(0, 100)
}

const HINTS = [
  ['Season Plans', /season|curriculum|\bweeks?\b/i],
  ['Practice Plans', /practice|session plan/i],
  ['Playbooks', /playbook|\bplays?\b|offense|defense|\bsets?\b/i],
  ['Drills & Workouts', /drill|workout|skills?\b/i],
  ['Scouting Reports', /scout/i],
  ['Strength Programs', /strength|lifting|weight room/i],
  ['Speed & Agility Programs', /speed|agility/i],
  ['Nutrition Plans', /nutrition/i],
  ['Mental Performance', /mental|mindset/i],
  ['Recruiting Guides', /recruit/i],
]
export const guessCategory = text => HINTS.find(([, test]) => test.test(text || ''))?.[0] || ''

const NOUNS = { 'Practice Plans': 'practice plan', 'Drills & Workouts': 'set of drills', Playbooks: 'playbook', 'Season Plans': 'season plan', 'Scouting Reports': 'scouting report', 'Nutrition Plans': 'nutrition plan', 'Strength Programs': 'strength program', 'Speed & Agility Programs': 'speed and agility program', 'Recruiting Guides': 'recruiting guide' }
const list = items => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]
const AGE_WORDS = { 'Under 8': 'under 8', '8 to 10': '8 to 10', '11 to 13': '11 to 13', 'High school': 'high school', 'College and up': 'college and up' }

// A plain first draft built only from what the coach picked
export function starterDescription({ sport, category, ages = [], inside = [], pages }) {
  const noun = NOUNS[category] || 'resource'
  const who = !sport || sport === 'Other' || sport === 'Multi-Sport' ? '' : sport.toLowerCase() + ' '
  const lines = [`A ${who}${noun} you can use right away.`.replace(/^A (?=[aeiou])/, 'An ')]
  if (ages.includes('All ages')) lines.push('Works for all ages.')
  else if (ages.length) lines.push(`Made for these ages: ${list(ages.map(a => AGE_WORDS[a] || a))}.`)
  if (inside.length) lines.push(`Comes with ${list(inside.map(i => i.toLowerCase()))}.`)
  if (pages > 1) lines.push(`${pages} pages.`)
  return lines.join(' ')
}

// "$12.50 " -> 12.5, "free" -> 0, "abc" -> NaN
export function readPrice(text) {
  const clean = String(text ?? '').trim().replace(/[$,\s]/g, '')
  if (/^free$/i.test(clean)) return 0
  return /^\d*\.?\d+$|^\d+\.$/.test(clean) ? Math.round(parseFloat(clean) * 100) / 100 : NaN
}

// What to tell someone when saving fails, without the computer talk
export function plainError(err) {
  const text = err?.message || ''
  if (/fetch|network|load failed|timed? ?out/i.test(text) || (typeof navigator !== 'undefined' && navigator.onLine === false)) return "Your internet connection dropped, so this didn't save. Nothing you typed is lost. Check your connection and try again."
  if (/jwt|token|not authenticated|row-level/i.test(text)) return "You've been logged out. Open the site in a new tab, log in, then come back here and try again."
  if (/too large|exceeded|maximum/i.test(text)) return 'That file is too big to upload. Try a smaller one.'
  return "That didn't save. Nothing you typed is lost. Please try again, and if it keeps happening, let us know."
}
