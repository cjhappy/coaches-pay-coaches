// Which listings are for young kids or new coaches. This only goes by what the
// coach picked or wrote themselves, so the site never promises it for them.
const YOUNG = ['Under 8', '8 to 10', '11 to 13', 'All ages']
const SAYS_SO = /\byouth\b|first[- ]time|parent coach|\bbeginners?\b|\brec\b|\b(?:[4-9]|1[0-3])u\b/i

export function forYouth(l) {
  const ages = l.highlights?.ages
  // Once a coach has picked ages, that's the answer
  if (ages?.length) return ages.some(a => YOUNG.includes(a))
  return l.highlights?.level === 'Beginner' || SAYS_SO.test(`${l.title} ${l.description}`)
}
