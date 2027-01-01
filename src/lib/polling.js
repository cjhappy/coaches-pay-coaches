import { useState, useEffect } from 'react'

// One background check shared by every part of the page that needs it. It
// stops while the tab is hidden, and runs again as soon as you come back.
export function makePoll({ every, empty, load }) {
  let person = null, value = empty, timer = null, request = null, checkedAt = 0
  const watchers = new Set()
  const set = next => { value = next; watchers.forEach(tell => tell(next)) }

  function check() {
    if (!person || document.hidden || request) return
    const asked = person
    checkedAt = Date.now()
    request = load(asked).then(next => { if (person === asked && next !== undefined) set(next) }).catch(() => {}).finally(() => { request = null; if (person !== asked) check() })
  }

  function use(userId) {
    const [current, tell] = useState(person === userId ? value : empty)
    useEffect(() => {
      if (!userId) { person = null; value = empty; tell(empty); return }
      watchers.add(tell)
      if (person !== userId) { person = userId; value = empty; tell(empty); check() }
      else if (Date.now() - checkedAt > every) check()
      if (watchers.size === 1) {
        clearInterval(timer)
        timer = setInterval(check, every)
        document.addEventListener('visibilitychange', check)
      }
      return () => {
        watchers.delete(tell)
        if (!watchers.size) { clearInterval(timer); document.removeEventListener('visibilitychange', check) }
      }
    }, [userId])
    return current
  }
  return { use, set, check }
}

// Runs `check` every so often while the page is open and on screen, and right
// away when someone comes back to it. Returns a way to stop.
export function whileOpen(check, every) {
  let checkedAt = Date.now()
  const run = () => { if (!document.hidden) { checkedAt = Date.now(); check() } }
  const back = () => { if (Date.now() - checkedAt > 10000) run() }
  const timer = setInterval(run, every)
  document.addEventListener('visibilitychange', back)
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back) }
}
