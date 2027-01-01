import { useState } from 'react'

export default function CopyForInstagram({ url }) {
  const [state, setState] = useState(null)
  async function copy() {
    try { await navigator.clipboard.writeText(url); setState('Copied. Paste it in Instagram.') } catch { setState("Couldn't copy. Use the address bar.") }
    setTimeout(() => setState(null), 3500)
  }
  return <button type="button" className="copy-instagram" onClick={copy}><span role="status">{state || 'Copy Link for Instagram'}</span></button>
}
