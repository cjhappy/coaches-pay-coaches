import { Link } from 'react-router-dom'

// For a new coach who doesn't know what to search for
export default function YouthAsk({ sport, title = 'First time coaching?' }) {
  const to = '/requests?' + new URLSearchParams({ new: '1', title: 'A first practice plan for my youth team', ...(sport && { sport }) })
  return (
    <div className="ask-strip">
      <div>
        <strong>{title}</strong>
        <span>Say your sport and how old your kids are. Any coach here can answer, and asking is free.</span>
      </div>
      <Link className="btn btn-green" to={to}>Ask for a Plan</Link>
    </div>
  )
}
