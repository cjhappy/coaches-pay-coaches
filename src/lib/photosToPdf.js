// Turns photos of paper (a handwritten practice plan, a whiteboard) into one
// PDF in the coach's own browser. A PDF can hold JPEGs as they are, so this
// needs no library.
const MAX_SIDE = 1700

async function toJpeg(photo) {
  const url = URL.createObjectURL(photo)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.82))
    if (!blob) throw new Error('Could not read a photo')
    return { width: canvas.width, height: canvas.height, bytes: new Uint8Array(await blob.arrayBuffer()) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function photosToPdf(photos, name = 'Photos.pdf') {
  const pages = []
  for (const photo of photos) pages.push(await toJpeg(photo)) // one at a time, so an old phone keeps up

  const text = new TextEncoder()
  const parts = []
  const starts = []
  let size = 0
  const add = part => { const bytes = typeof part === 'string' ? text.encode(part) : part; parts.push(bytes); size += bytes.length }
  const object = (number, ...body) => { starts[number] = size; add(number + ' 0 obj\n'); body.forEach(add); add('\nendobj\n') }

  add('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}] >>`)
  pages.forEach((page, i) => {
    const id = 3 + i * 3
    // Letter paper, turned to match the photo, which sits in the middle
    const [w, h] = page.width > page.height ? [792, 612] : [612, 792]
    const fit = Math.min(w / page.width, h / page.height)
    const [iw, ih] = [page.width * fit, page.height * fit]
    const draw = `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${((w - iw) / 2).toFixed(2)} ${((h - ih) / 2).toFixed(2)} cm /P Do Q`
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`)
    object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`, page.bytes, '\nendstream')
    object(id + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
  })
  const table = size
  add(`xref\n0 ${starts.length}\n0000000000 65535 f \n` + starts.slice(1).map(s => String(s).padStart(10, '0') + ' 00000 n \n').join(''))
  add(`trailer\n<< /Size ${starts.length} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF`)
  return new File(parts, name, { type: 'application/pdf' })
}
