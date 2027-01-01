// Founders who don't sell. Their page says who's behind the site instead of
// showing an empty store.
export const FOUNDERS = { cjhappy: { title: 'Founder' } }
export const founderOf = (coach, listings) => listings?.length ? null : FOUNDERS[coach?.handle] || null
