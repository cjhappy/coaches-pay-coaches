import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const SITE = 'https://coachespaycoaches.org'

// Runs on every page change: starts new pages at the top (Back and Forward
// keep their place), tells screen readers which page this is, and tells
// search engines this page's own address.
export default function PageChange() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const first = useRef(true)
  const [said, setSaid] = useState('')

  useEffect(() => {
    if (type !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  // A normal website does this by itself when a page loads. Here it has to be
  // done by hand: the keyboard starts from the top, and the title is read out.
  useEffect(() => {
    if (first.current) { first.current = false; return }
    const timer = setTimeout(() => {
      setSaid(document.title.split(' | ')[0])
      const on = document.activeElement
      if (!on || on === document.body || !document.getElementById('main')?.contains(on)) document.getElementById('main')?.focus({ preventScroll: true })
    }, 400)
    return () => clearTimeout(timer)
  }, [pathname])

  useEffect(() => {
    let link = document.querySelector('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.href = SITE + pathname
  }, [pathname])

  // Past the menu, straight to the page's own heading
  function skip(e) {
    e.preventDefault()
    const target = document.querySelector('#main h1') || document.getElementById('main')
    target.tabIndex = -1
    target.focus()
  }

  return (
    <>
      <a className="skip-link" href="#main" onClick={skip}>Skip to the page</a>
      <p className="sr-only" role="status">{said}</p>
    </>
  )
}
