import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const SITE = 'https://coachespaycoaches.org'

// Runs on every page change: starts new pages at the top (Back and Forward
// keep their place), and tells search engines this page's own address.
export default function PageChange() {
  const { pathname } = useLocation()
  const type = useNavigationType()

  useEffect(() => {
    if (type !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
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

  return null
}
