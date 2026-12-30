// Profile fields the browser is allowed to load. Email is left out on
// purpose: the database refuses to send it, so select('*') on profiles
// fails. A new profile column must be added here and granted in Supabase.
export const PROFILE_COLUMNS = [
  'id', 'full_name', 'handle', 'role', 'bio', 'avatar_url', 'created_at',
  'is_admin', 'verified', 'tagline', 'website_url', 'instagram_url',
  'twitter_url', 'banner_url', 'banner_color', 'featured_listing_ids',
  'referral_code', 'stripe_account_id', 'stripe_charges_enabled',
  'stripe_payouts_enabled',
].join(', ')
