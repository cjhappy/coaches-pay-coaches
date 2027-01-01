// Which people on the news list to download. Each matches one group you'd
// write a different email to.
export const GROUPS = [
  ['all', 'Everyone', () => true],
  ['buyers', 'Buyers', p => /buyer/i.test(p.who)],
  ['sellers', 'Sellers', p => /seller/i.test(p.who)],
  ['notposted', 'Sellers who haven\'t posted', p => /seller/i.test(p.who) && !p.posted],
  ['original', 'Original Coaches', p => p.original_number > 0],
  ['noaccount', 'No account yet', p => p.who === 'No account yet'],
  ['leagues', 'Leagues, clubs and schools', p => /^League/.test(p.who)],
]

// A spreadsheet runs anything that starts like a formula, so those get a quote
const cell = value => {
  let text = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text
  return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
}
// The first three columns are the names Resend looks for when you import
export function toCsv(people) {
  const rows = people.map(p => {
    const [first, ...rest] = (p.name || '').trim().split(/\s+/)
    return [p.email, first, rest.join(' '), p.who, p.sport, p.posted ? 'yes' : 'no', p.original_number, p.source, p.since?.slice(0, 10)]
  })
  return [['email', 'first_name', 'last_name', 'group', 'sport', 'posted', 'original_coach', 'came_from', 'said_yes_on'], ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
