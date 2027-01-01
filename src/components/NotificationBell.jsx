import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import NavIcon, { Count } from './NavIcon'
import { useNotifications } from '../hooks/useNotifications'

const MESSAGES = {
  follow: (n) => `${n.actor_name || 'A coach'} started following you`,
  review: (n) => `${n.actor_name || 'A coach'} reviewed "${n.content_title || 'your listing'}"`,
  sale: (n) => `${n.actor_name || 'A coach'} purchased "${n.content_title || 'your listing'}"`,
  comment: (n) => `${n.actor_name || 'A coach'} commented on "${n.content_title || 'your listing'}"`,
  new_listing: (n) => `${n.actor_name || 'A coach you follow'} posted "${n.content_title || 'a new resource'}"`,
  request_reply: (n) => `${n.actor_name || 'A coach'} replied to your request "${n.content_title || ''}"`,
  file_update: (n) => `There's a new version of "${n.content_title || 'a resource you bought'}"`,
  dispute: (n) => `A payment for "${n.content_title || 'your listing'}" was disputed`,
}

function timeAgo(dateStr) {
  const seconds = Math.floor((Date.now() - new Date(dateStr)) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return minutes + ' min ago'
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours + ' hr ago'
  const days = Math.floor(hours / 24)
  if (days < 7) return days === 1 ? 'yesterday' : days + ' days ago'
  return new Date(dateStr).toLocaleDateString()
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const { notifications, unreadCount, markAllRead } = useNotifications()
  const [open, setOpen] = useState(false)
  const button = useRef(null)

  function handleOpen() {
    const next = !open
    setOpen(next)
    if (next) markAllRead()
  }

  function handleClick(n) {
    setOpen(false)
    if (n.type === 'follow') navigate('/coach/' + n.actor_id)
    else if (n.type === 'review' || n.type === 'comment' || n.type === 'new_listing') navigate('/listing/' + n.content_id)
    else if (n.type === 'request_reply') navigate('/requests/' + n.content_id)
    else if (n.type === 'file_update') navigate('/purchases')
    else if (n.type === 'sale' || n.type === 'dispute') navigate('/seller')
  }

  useEffect(() => {
    if (!open) return
    const close = e => { if (e.key === 'Escape') { setOpen(false); button.current?.focus() } }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])

  return (
    <div className="nav-menu-spot">
      <button ref={button} type="button" className="nav-tool nav-bell" aria-expanded={open} onClick={handleOpen}>
        <NavIcon name="alerts" /><span>Alerts</span><Count n={unreadCount} />
      </button>
      {open && (
        <>
          <div className="account-menu-backdrop" onClick={() => setOpen(false)} />
          <div className="account-menu alerts">
            <h2>Alerts</h2>
            {notifications.length === 0
              ? <p>Nothing yet. New followers, sales and answers show up here.</p>
              : notifications.map(n => (
                <button key={n.id} type="button" className={n.read ? undefined : 'new'} onClick={() => handleClick(n)}>
                  <span>{MESSAGES[n.type] ? MESSAGES[n.type](n) : 'New notification'}</span>
                  <small>{timeAgo(n.created_at)}</small>
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  )
}
