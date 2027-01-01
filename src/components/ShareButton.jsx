import { useState } from 'react'

// Opens the phone's own share menu. On a computer it copies the link.
export default function ShareButton({ url, title, label = 'Share', className = 'btn btn-ghost', style }) {
  const [copied, setCopied] = useState(false)
  async function share() {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: title + ' on Coaches Pay Coaches', url }); return } catch (err) { if (err.name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch { window.prompt('Copy this link:', url) }
  }
  return <button type="button" className={className} style={style} onClick={share}><span aria-live="polite">{copied ? 'Link Copied' : label}</span></button>
}
