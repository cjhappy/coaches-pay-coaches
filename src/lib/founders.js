// The people who run the site, by page address or account. Buyers should know
// when a listing is from one of us, so this shows in place of "Verified".
const TEAM = {
  cjhappy: { title: 'COO', note: 'is the Chief Operating Officer of Coaches Pay Coaches.' },
  '2eeee4cd-4904-4127-85a6-9f8b6c84bd4e': { title: 'Owner', note: 'owns Coaches Pay Coaches.' }, // Chris Giordano
}
const member = coach => TEAM[coach?.id] || TEAM[coach?.handle] || null
export const teamTitle = coach => member(coach)?.title || null
export const teamNote = coach => member(coach)?.note || null

// The ones who don't sell. Their page says who's behind the site instead of
// showing an empty store.
export const founderOf = (coach, listings) => listings?.length || !teamTitle(coach) ? null : { title: teamTitle(coach) }
