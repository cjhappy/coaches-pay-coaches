import { useState, useEffect, useRef } from 'react'
import { SIZES, drawShareGraphic } from '../lib/shareGraphic'

export default function ShareGraphic({ listing, sellerName, justPublished, onClose }) {
  const dialog = useRef(null)
  const [size, setSize] = useState('post')
  const [image, setImage] = useState(null) // { blob, url }
  const [error, setError] = useState(false)
  const [copied, setCopied] = useState(false)

  const link = 'https://coachespaycoaches.org/listing/' + listing.id
  const caption = `${listing.title}\n${Number(listing.price) === 0 ? 'Free' : '$' + Number(listing.price).toFixed(2)} on Coaches Pay Coaches\n${link}`
  const fileName = (listing.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50) || 'listing') + `-${size}.png`

  useEffect(() => { dialog.current?.showModal() }, [])

  useEffect(() => {
    let current = true, url
    setImage(null)
    setError(false)
    drawShareGraphic(listing, sellerName, size)
      .then(blob => { if (current) setImage({ blob, url: url = URL.createObjectURL(blob) }) })
      .catch(err => { console.error(err); if (current) setError(true) })
    return () => { current = false; if (url) URL.revokeObjectURL(url) }
  }, [listing, sellerName, size])

  const file = image && new File([image.blob], fileName, { type: 'image/png' })
  const canShare = !!file && !!navigator.canShare?.({ files: [file] }) && window.matchMedia('(pointer: coarse)').matches

  async function handleShare() {
    try { await navigator.share({ files: [file], text: caption }) } catch { /* closed without sharing */ }
  }
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(caption)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* the caption is on screen to select by hand */ }
  }

  return (
    <dialog ref={dialog} className="share-dialog" aria-label="Share graphic" onClose={onClose}>
      <div className="share-head">
        <h2 className="shelf-title">{justPublished ? "It's live. Tell people about it." : 'Share graphic'}</h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current.close()}>×</button>
      </div>
      <div className="share-body">
        <div className="share-preview">
          {error ? <p role="alert" className="auth-error">We couldn't make the image. Close this and try again.</p>
            : image ? <img src={image.url} alt={`Preview: ${listing.title}`} />
            : <p className="muted" role="status">Making your image...</p>}
        </div>
        <div className="share-side">
          <div>
            <div className="form-label">Where will you post it?</div>
            <div className="pill-row">
              {Object.entries(SIZES).map(([key, s]) => <button key={key} type="button" className="sport-choice" aria-pressed={size === key} onClick={() => setSize(key)}>{s.label}</button>)}
            </div>
          </div>
          {canShare && <button type="button" className="btn btn-green" style={{ justifyContent: 'center' }} onClick={handleShare}>Share</button>}
          <a className={canShare ? 'btn btn-ghost-dark' : 'btn btn-green'} style={{ justifyContent: 'center', opacity: image ? 1 : .5, pointerEvents: image ? 'auto' : 'none' }} href={image?.url} download={fileName}>Download Image</a>
          <div>
            <label className="form-label" htmlFor="share-caption">Caption</label>
            <textarea id="share-caption" className="form-input" readOnly rows={4} value={caption} style={{ resize: 'none', fontSize: '.88rem' }} />
          </div>
          <button type="button" className="btn btn-ghost-dark" style={{ justifyContent: 'center' }} onClick={handleCopy}>{copied ? 'Copied' : 'Copy Caption'}</button>
        </div>
      </div>
    </dialog>
  )
}
