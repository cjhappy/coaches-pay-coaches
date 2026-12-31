import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { peek, remember } from '../lib/cache'

function toShow(settings) {
  let dismissed = null
  try { dismissed = localStorage.getItem('cpc_bar_closed') } catch { /* storage blocked */ }
  return settings?.banner_on && settings.banner_text && dismissed !== settings.banner_text ? settings : null
}

// The strip above the navigation. Admins write it on the Admin page.
export default function AnnouncementBar() {
  const [bar, setBar] = useState(() => toShow(peek('bar')))

  useEffect(() => {
    supabase.from('site_settings').select('banner_on, banner_text, banner_link, updated_at').eq('id', 1).maybeSingle()
      .then(({ data, error }) => {
        if (error) return
        remember('bar', data, { keep: true })
        setBar(toShow(data))
      })
  }, [])

  // Makes room for the bar above the fixed navigation
  useEffect(() => {
    document.documentElement.classList.toggle('has-bar', !!bar)
    return () => document.documentElement.classList.remove('has-bar')
  }, [bar])

  if (!bar) return null

  function close() {
    try { localStorage.setItem('cpc_bar_closed', bar.banner_text) } catch { /* storage blocked */ }
    setBar(null)
  }
  const link = bar.banner_link
  return (
    <div className="announcement-bar" role="region" aria-label="Announcement">
      {!link ? <span>{bar.banner_text}</span>
        : link.startsWith('/') ? <Link to={link}>{bar.banner_text}</Link>
        : <a href={link}>{bar.banner_text}</a>}
      <button type="button" aria-label="Close announcement" onClick={close}>×</button>
    </div>
  )
}
