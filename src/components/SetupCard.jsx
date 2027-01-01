import { useState } from 'react'

// What's left to set up. Shows the next step big and keeps the rest tucked
// away. Each step is { label, done, cta, go }.
export default function SetupCard({ title, steps, doneText }) {
  const [open, setOpen] = useState(false)
  const done = steps.filter(s => s.done).length
  const next = steps.find(s => !s.done)
  if (!next) return doneText ? <p className="setup-done">{doneText}</p> : null
  return (
    <section className="cpc-card setup-card" aria-label={title}>
      <div className="setup-top">
        <div>
          <small>{title}: {done} of {steps.length} done</small>
          <strong>Next: {next.label}</strong>
        </div>
        <button type="button" className="btn btn-green" onClick={next.go}>{next.cta}</button>
      </div>
      <div className="setup-bar" aria-hidden="true">{steps.map((s, i) => <span key={i} className={i < done ? 'on' : ''} />)}</div>
      <button type="button" className="link-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide steps' : 'See all steps'}</button>
      {open && (
        <ul>
          {steps.map(s => (
            <li key={s.label} className={s.done ? 'done' : ''}>
              <span aria-hidden="true">{s.done ? '✓' : ''}</span>
              <span>{s.label}{s.done && <span className="sr-only"> (done)</span>}</span>
              {!s.done && <button type="button" className="btn btn-ghost-dark" onClick={s.go}>{s.cta}</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
