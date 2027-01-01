import { useState, useRef, useEffect } from 'react'

// The preview pages on a listing. Tap one to see it full size.
export default function LookInside({ listing }) {
  const previews = listing.previews || []
  const [open, setOpen] = useState(null)
  const box = useRef(null)
  useEffect(() => { if (open !== null && !box.current?.open) box.current?.showModal() }, [open])
  if (!previews.length) return null
  const move = by => setOpen(i => (i + by + previews.length) % previews.length)

  return (
    <section className="look-inside" aria-label="Preview pages">
      <div className="section-label">Look Inside</div>
      <div className="look-inside-row">
        {previews.map((url, i) => (
          <button key={url} type="button" onClick={() => setOpen(i)} aria-label={`Open preview page ${i + 1} of ${previews.length}`}>
            <img src={url} alt={`${listing.title}, preview page ${i + 1}`} loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
      {open !== null && (
        <dialog ref={box} className="look-inside-box" aria-label="Preview" onClose={() => setOpen(null)} onClick={e => { if (e.target === box.current) box.current.close() }}
          onKeyDown={e => { if (previews.length > 1 && e.key === 'ArrowRight') move(1); if (previews.length > 1 && e.key === 'ArrowLeft') move(-1) }}>
          <img src={previews[open]} alt={`${listing.title}, preview page ${open + 1}`} />
          <div>
            {previews.length > 1 && <button type="button" className="btn btn-ghost" onClick={() => move(-1)}>Previous</button>}
            {previews.length > 1 && <span>{open + 1} of {previews.length}</span>}
            {previews.length > 1 && <button type="button" className="btn btn-ghost" onClick={() => move(1)}>Next</button>}
            <button type="button" className="btn btn-green" autoFocus onClick={() => box.current.close()}>Close</button>
          </div>
        </dialog>
      )}
    </section>
  )
}
