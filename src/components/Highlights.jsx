import { factsOf } from '../lib/highlights'

const ICONS = {
  file: 'M12 4v11m0 0l-4-4m4 4l4-4M5 20h14', pages: 'M7 3h7l4 4v14H7zM14 3v4h4', ages: 'M12 11a4 4 0 100-8 4 4 0 000 8zM5 21c0-4 3-7 7-7s7 3 7 7',
  level: 'M5 20v-5m7 5V10m7 10V4', time: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', players: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3 3-6 6-6s6 3 6 6M16 5a3 3 0 010 6m2 3c2 1 3 3 3 6',
  gear: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', inside: 'M5 12l4 4L19 6',
}

export default function Highlights({ listing }) {
  const facts = factsOf(listing)
  if (facts.length < 2) return null // the file type alone isn't worth a box
  return (
    <section className="highlights" aria-label="Highlights">
      <div className="section-label">Highlights</div>
      <dl>
        {facts.map(([icon, label, value]) => (
          <div key={label}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[icon]} /></svg>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
