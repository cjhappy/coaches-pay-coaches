import { createClient } from '@supabase/supabase-js'
import './arrival' // reads the address before the login code below clears it
import { makeQuickFetch } from './quickFetch'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

// With "Remember me" off, the login is kept only until the browser is closed
const FORGET = 'cpc_forget_login'
const safely = action => { try { return action() } catch { return null } }
const memory = new Map() // used when the browser blocks storage
export const loginStorage = {
  getItem: key => safely(() => sessionStorage.getItem(key) ?? localStorage.getItem(key)) ?? memory.get(key) ?? null,
  setItem: (key, value) => {
    memory.set(key, value)
    safely(() => {
      const forget = sessionStorage.getItem(FORGET) === '1'
      ;(forget ? localStorage : sessionStorage).removeItem(key)
      ;(forget ? sessionStorage : localStorage).setItem(key, value)
    })
  },
  removeItem: key => {
    memory.delete(key)
    safely(() => { sessionStorage.removeItem(key); localStorage.removeItem(key) })
  },
}

export function rememberLogin(remember) {
  safely(() => remember ? sessionStorage.removeItem(FORGET) : sessionStorage.setItem(FORGET, '1'))
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: loginStorage },
  global: { fetch: makeQuickFetch(SUPABASE_ANON_KEY) },
})
