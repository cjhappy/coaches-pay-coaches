import { savedSource } from '../lib/source'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase, rememberLogin, loginStorage } from '../lib/supabase'
import { PROFILE_COLUMNS } from '../lib/profileColumns'
import { listingsChanged } from '../lib/listings'

const AuthContext = createContext({})

// Your own profile from last time, so pages don't wait on it. Kept in the
// same place as your login, so it goes when that does.
const PROFILE_KEY = 'cpc_profile'
function savedProfile(userId) {
  try {
    const saved = JSON.parse(loginStorage.getItem(PROFILE_KEY))
    return saved?.id === userId ? saved : null
  } catch { return null }
}

// The same person as before keeps the same object, so pages don't reload
// their information every time the login is checked in the background
const sameUser = (a, b) => a?.id === b?.id && a?.updated_at === b?.updated_at && a?.email === b?.email

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileFresh, setProfileFresh] = useState(false)
  const [accountGone, setAccountGone] = useState(false)
  const asking = useRef(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      showUser(session)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => showUser(session)
    )
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (profile && profile.id === user?.id) loginStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  }, [profile, user])

  // A login saved in this browser outlives the account it belongs to. So when
  // the profile is missing, ask the server, and log out if it's really gone.
  async function checkAccount() {
    const { data, error } = await supabase.auth.getUser()
    const gone = error ? error.code === 'user_not_found' || error.status === 403 || error.status === 404 : !!data?.user
    if (!gone) return // a dropped connection never logs anyone out
    setAccountGone(true)
    await supabase.auth.signOut({ scope: 'local' })
  }

  // The same check for a page that was left open, when they come back to it
  useEffect(() => {
    if (!user) return
    let last = Date.now()
    const check = async () => {
      if (document.hidden || Date.now() - last < 60000) return
      last = Date.now()
      const { data, error } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle()
      if (!error && !data) checkAccount()
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [user?.id])

  // These show on your listings too. When one changes (a new photo, a new
  // address, Stripe connected), the rest of the site picks it up right away.
  const shown = useRef(null)
  useEffect(() => {
    const now = profile && JSON.stringify([profile.id, profile.full_name, profile.avatar_url, profile.handle, profile.verified, profile.role, profile.stripe_charges_enabled])
    if (now && shown.current && shown.current !== now) listingsChanged()
    shown.current = now
  }, [profile])

  function showUser(session) {
    const next = session?.user ?? null
    setUser(before => sameUser(before, next) ? before : next)
    if (!next) {
      asking.current = null
      loginStorage.removeItem(PROFILE_KEY)
      setProfile(null)
      setProfileFresh(false)
      setLoading(false)
      return
    }
    const saved = savedProfile(next.id)
    if (saved) {
      setProfile(before => before?.id === next.id ? before : saved)
      setLoading(false)
    }
    fetchProfile(next.id)
  }

  async function fetchProfile(userId) {
    if (asking.current === userId) return
    asking.current = userId
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .single()
    if (asking.current !== userId) return // logged out or switched meanwhile
    asking.current = null
    if (error?.code === 'PGRST116') await checkAccount() // no such profile
    if (!error) { setProfile(data); setAccountGone(false) }
    setProfileFresh(true)
    setLoading(false)
  }

  async function signUp({ email, password, fullName, role, news }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role, source: savedSource(), ...(news && { news: 'yes' }) } }
    })
    return { data, error }
  }

  async function signIn({ email, password, rememberMe = true }) {
    rememberLogin(rememberMe)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    return { data, error }
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  return (
 <AuthContext.Provider value={{ user, profile, setProfile, profileFresh, loading, accountGone, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)