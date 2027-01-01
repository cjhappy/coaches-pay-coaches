import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

// Lets a coach choose what buyers see before paying. `onChange` gets
// { pages, previews }, where a preview is a new { blob, url } or a saved address.
export default function PreviewPicker({ file, listing, onChange }) {
  const saved = listing?.previews || []
  const isPdf = name => /\.pdf$/i.test(name || '')
  const [shots, setShots] = useState(saved.map(url => ({ url })))
  const [pages, setPages] = useState(null) // known once a PDF has been opened
  const [status, setStatus] = useState('ready') // ready, working, failed
  const [on, setOn] = useState(!listing || saved.length > 0)
  const pdf = useRef(null)
  const tools = useRef(null)
  const latest = useRef(0)

  function show(next, count = pages) {
    setShots(next)
    onChange({ pages: count, previews: next.map(s => s.blob ? s : s.url) })
  }

  async function read(getFile) {
    const request = ++latest.current
    setStatus('working')
    onChange({ busy: true, pages: null, previews: [] })
    try {
      const source = await getFile()
      tools.current ||= await import('../lib/preview')
      const doc = await tools.current.openPdf(source)
      if (request !== latest.current) return
      pdf.current = doc
      setPages(doc.numPages)
      const next = []
      for (const number of tools.current.defaultPages(doc.numPages)) next.push(await tools.current.makePreview(doc, number))
      if (request !== latest.current) return
      setOn(true)
      show(next, doc.numPages)
      setStatus('ready')
    } catch (err) {
      if (request !== latest.current) return
      console.error('Could not make previews:', err.message)
      pdf.current = null
      setPages(null)
      show(file ? [] : saved.map(url => ({ url })), null) // pictures of an old file never describe a new one
      setStatus('failed')
    }
  }

  // A new file replaces the pictures of the old one
  useEffect(() => {
    if (!file) return
    if (isPdf(file.name)) read(async () => file)
    else { latest.current++; pdf.current = null; setPages(null); setStatus('ready'); show([], null) }
  }, [file])

  const fromSaved = () => read(async () => {
    const { data, error } = await supabase.storage.from('listings-files').createSignedUrl(listing.file_url, 300)
    if (error) throw error
    const res = await fetch(data.signedUrl)
    if (!res.ok) throw new Error('file ' + res.status)
    return res.blob()
  })

  async function swap(index, number) {
    const request = ++latest.current
    setStatus('working')
    try {
      const shot = await tools.current.makePreview(pdf.current, number)
      if (request === latest.current) show(shots.map((s, i) => i === index ? shot : s))
      if (request === latest.current) setStatus('ready')
    } catch { if (request === latest.current) setStatus('failed') }
  }

  function toggle(e) {
    setOn(e.target.checked)
    if (e.target.checked && !shots.length && !file) { fromSaved(); return }
    onChange({ pages, previews: e.target.checked ? shots.map(s => s.blob ? s : s.url) : [] })
  }

  const name = file?.name || listing?.file_name
  if (!name) return null
  if (!isPdf(name)) return <p className="muted preview-note">Previews are made from PDFs. To show one, save your file as a PDF and upload that.</p>
  const partly = pages && pages <= 5

  return (
    <div className="preview-picker">
      <label className="found-toggle" style={{ margin: 0 }}><input type="checkbox" checked={on} onChange={toggle} /> <strong>Show buyers a preview</strong></label>
      {on && (
        <>
          <p className="muted preview-note">
            {pages ? `${pages} ${pages === 1 ? 'page' : 'pages'}. ` : ''}
            {partly ? 'This is a short file, so buyers only see the top of one page. The rest is blurred for good.'
              : pages ? `Buyers see ${shots.length === 1 ? 'one page' : shots.length + ' pages'}, stamped PREVIEW.`
              : saved.length ? 'This is what buyers see now.' : 'See what buyers would get to look at. Short files only show part of one page.'}
          </p>
          {shots.length > 0 && (
            <div className="preview-shots" aria-busy={status === 'working'}>
              {shots.map((shot, i) => (
                <div key={i}>
                  <img src={shot.url} alt={'Preview ' + (i + 1)} />
                  {pages > 1 && shot.number && (
                    <label>Page <select value={shot.number} disabled={status === 'working'} onChange={e => swap(i, Number(e.target.value))}>
                      {Array.from({ length: pages }, (_, n) => n + 1).filter(n => n === shot.number || !shots.some(s => s.number === n)).map(n => <option key={n}>{n}</option>)}
                    </select></label>
                  )}
                </div>
              ))}
            </div>
          )}
          {status === 'working' && <p role="status" className="muted preview-note">Making your preview...</p>}
          {status === 'failed' && <p role="alert" className="preview-note" style={{ color: '#b91c1c' }}>We couldn't make a preview from this file. You can still save your listing. A PDF with a password won't work.</p>}
          {!file && !pages && status !== 'working' && <button type="button" className="btn btn-ghost-dark" style={{ padding: '8px 16px', fontSize: '.875rem' }} onClick={fromSaved}>{saved.length ? 'Choose Different Pages' : 'Make a Preview'}</button>}
        </>
      )}
    </div>
  )
}
