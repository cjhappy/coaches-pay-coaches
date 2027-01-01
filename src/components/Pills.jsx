// Buttons to tap instead of a list to open. `one` allows a single pick.
export default function Pills({ label, options, value, onChange, one }) {
  const on = o => one ? value === o : value.includes(o)
  const pick = o => one ? (value === o ? '' : o) : on(o) ? value.filter(v => v !== o) : options.filter(x => x === o || value.includes(x))
  return (
    <fieldset className="pick-pills">
      <legend className="post-label">{label}</legend>
      {options.map(o => <button key={o} type="button" aria-pressed={on(o)} onClick={() => onChange(pick(o))}>{o}</button>)}
    </fieldset>
  )
}
