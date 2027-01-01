// What the busiest pages ask the database for. src/early.js asks first, while
// the rest of the site is still downloading, and the pages pick up its
// answers, so both have to use these exact words.
export const CATALOG_PAGE = 500
export const CATALOG_SELECT = 'id,title,description,sport,category,price,team_price,thumbnail_url,file_name,highlights,seller_id,created_at,profiles(full_name,avatar_url,verified,handle,stripe_charges_enabled),reviews(rating)'
export const LISTING_SELECT = '*,profiles(full_name,handle,stripe_charges_enabled,avatar_url,verified,founding_number),reviews(*,profiles!reviews_buyer_id_fkey(full_name,avatar_url))'

// Profile fields the browser is allowed to load. Email is left out on
// purpose: the database refuses to send it, so select('*') on profiles
// fails. A new profile column must be added here and granted in Supabase.
export const PROFILE_COLUMNS = 'id,full_name,handle,role,bio,avatar_url,created_at,is_admin,verified,tagline,website_url,instagram_url,twitter_url,banner_url,banner_color,main_sport,team_ages,coach_role,town,founding_number,featured_listing_ids,referral_code,stripe_account_id,stripe_charges_enabled,stripe_payouts_enabled'
export const COACH_SELECT = PROFILE_COLUMNS + ',listings(*),followers!followers_following_id_fkey(count),following:followers!followers_follower_id_fkey(count),reviews!reviews_seller_id_fkey(*,profiles!reviews_buyer_id_fkey(full_name),listings(title))'
export const COACHES_SELECT = PROFILE_COLUMNS + ',listings(id,sport,price),followers!followers_following_id_fkey(count)'
