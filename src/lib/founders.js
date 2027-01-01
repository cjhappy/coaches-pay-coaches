// The people who run the site, by page address or account. Buyers should know
// when a listing is from one of us, so this shows in place of "Verified".
const TEAM = {
  cjhappy: 'Founder',
  '2eeee4cd-4904-4127-85a6-9f8b6c84bd4e': 'Co-founder', // Chris Giordano
}
export const teamTitle = coach => TEAM[coach?.id] || TEAM[coach?.handle] || null

// Founders who don't sell. Their page says who's behind the site instead of
// showing an empty store.
export const founderOf = (coach, listings) => listings?.length || !teamTitle(coach) ? null : { title: teamTitle(coach) }
