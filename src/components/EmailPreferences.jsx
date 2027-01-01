import { useEmailPreferences } from '../hooks/useEmailPreferences'

const OPTIONS = [
  { key: 'news_emails', label: 'CPC news', detail: 'New plans, tips for getting started, and news from CJ and Chris.' },
  { key: 'message_emails', label: 'New messages', detail: 'An email when someone messages you, at most once an hour per conversation.' },
  { key: 'comment_emails', label: 'New comments', detail: 'An email when someone comments on one of your listings.' },
  { key: 'update_emails', label: 'New versions', detail: 'An email when a coach updates something you bought.' },
  { key: 'weekly_recap', label: 'Weekly recap', detail: 'Your sales, listing views, new followers and new posts from coaches you follow, every Monday. Skipped if nothing happened.' },
]

export default function EmailPreferences() {
  const { preferences, setPreference, error } = useEmailPreferences()
  return (
    <div>
      {OPTIONS.map(o => (
        <label key={o.key} className="switch-row">
          <span>
            <strong>{o.label}</strong>
            <span className="muted">{o.detail}</span>
          </span>
          <input type="checkbox" role="switch" className="switch" disabled={!preferences} checked={!!preferences?.[o.key]} onChange={e => setPreference(o.key, e.target.checked)} />
        </label>
      ))}
      {error && <p role="alert" className="auth-error" style={{ marginTop: '1rem' }}>{error}</p>}
      <p className="muted" style={{ fontSize: '.875rem', marginTop: '1rem' }}>You'll always get emails about your orders, sales and account security.</p>
    </div>
  )
}
