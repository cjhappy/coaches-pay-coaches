export const COACH_ROLES = ['Parent coach', 'Head coach', 'Assistant coach', 'Private trainer', 'Strength coach', 'PE teacher', 'Athletic trainer', 'Nutritionist', 'Sports psychologist', 'Other']

const list = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1)
const an = word => (/^[aeiou]/i.test(word) ? 'an ' : 'a ') + word

// "8 to 10" and "High school" -> "ages 8 to 10 and high school"
export function agesPhrase(ages = []) {
  if (!ages.length) return ''
  if (ages.includes('All ages')) return 'all ages'
  const words = ages.map(a => a.toLowerCase())
  return (/\d/.test(words[0]) ? 'ages ' : '') + list(words)
}

// A first draft of the "about you" box, made only from what they tapped
export function starterBio({ role, sport, ages, town }) {
  const job = role && role !== 'Other' ? `I'm ${/^PE/.test(role) ? 'a ' + role : an(role.toLowerCase())}` : ''
  const place = town?.trim() ? ` in ${town.trim()}` : ''
  const first = job ? `${job}${place}. ` : place ? `I'm${place}. ` : ''
  const sportWord = !sport || sport === 'Other' ? '' : sport === 'Multi-Sport' ? 'athletes in several sports' : sport === 'Track & Field' ? 'track and field athletes' : `${sport.toLowerCase()} athletes`
  const who = sportWord || 'athletes'
  const phrase = agesPhrase(ages)
  return `${first}I work with ${who}${phrase ? `, ${phrase}` : ''}.`
}
