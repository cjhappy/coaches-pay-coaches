import { useState } from 'react'

// Lets anyone make the whole site bigger. early.js puts the choice back on
// the next visit, before the page is drawn. Keep the sizes the same there.
const SIZES = [['normal', 'Normal text', '1rem'], ['big', 'Big text', '1.2rem'], ['biggest', 'Biggest text', '1.45rem']]

export default function TextSize() {
  const [size, setSize] = useState(() => document.documentElement.dataset.text || 'normal')
  function pick(next) {
    if (next === 'normal') delete document.documentElement.dataset.text
    else document.documentElement.dataset.text = next
    try { localStorage.setItem('cpc_text', next) } catch { /* storage blocked */ }
    setSize(next)
  }
  return (
    <div className="text-size" role="group" aria-label="Text size">
      <span aria-hidden="true">Text size</span>
      {SIZES.map(([key, label, fontSize]) => <button key={key} type="button" aria-label={label} title={label} aria-pressed={size === key} style={{ fontSize }} onClick={() => pick(key)}>A</button>)}
    </div>
  )
}
