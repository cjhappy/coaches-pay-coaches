import { useState } from 'react'
import { needsPreview, addPreviews } from '../lib/savePreviews'

// One tap gives every listing without a preview one, instead of editing each.
// onDone gets { id: changes } for the ones that worked.
export default function AddPreviews({ listings, onDone }) {
  const waiting = listings.filter(needsPreview)
  const [at, setAt] = useState(null) // which one it's on
  const [total, setTotal] = useState(0)
  const [result, setResult] = useState(null) // { made, failed: [titles] }

  async function run() {
    const list = waiting
    const done = {}, failed = []
    setResult(null)
    setTotal(list.length)
    for (const [i, listing] of list.entries()) {
      setAt(i + 1)
      try { done[listing.id] = await addPreviews(listing) } catch (err) {
        console.error('Could not make a preview:', err?.message)
        failed.push(listing.title)
      }
    }
    setAt(null)
    setResult({ made: Object.keys(done).length, failed })
    onDone(done)
  }

  if (!waiting.length && !result) return null
  const many = waiting.length !== 1
  return (
    <section className="cpc-card add-previews">
      {at ? (
        <div role="status">
          <h3>Making previews: {at} of {total}</h3>
          <div className="progress" aria-hidden="true"><span style={{ width: `${at / total * 100}%` }} /></div>
          <p>Keep this page open until it's done.</p>
        </div>
      ) : result ? (
        <div role="status">
          <h3>{result.made ? `Done. ${result.made} ${result.made === 1 ? 'listing has' : 'listings have'} a preview now.` : "That didn't work."}</h3>
          <p>{result.failed.length ? <>We couldn't make one for: {result.failed.join(', ')}. The file may have a password.</> : 'Want different pages? Tap Edit on any listing.'}</p>
        </div>
      ) : (
        <>
          <div>
            <h3>{waiting.length} {many ? 'listings have' : 'listing has'} no preview</h3>
            <p>Coaches want to see it before they pay. We'll show a page or two stamped PREVIEW. Short files only show part of one page.</p>
          </div>
          <button type="button" className="btn btn-green" onClick={run}>{many ? `Add Previews to All ${waiting.length}` : 'Add a Preview'}</button>
        </>
      )}
    </section>
  )
}
