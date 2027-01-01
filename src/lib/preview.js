// Makes preview pictures of a PDF in the coach's own browser. Only the
// finished pictures are uploaded, so what they hide can't be recovered.
//
// The shorter the file, the less is shown, so a two-page plan is never
// given away for free.
// The "legacy" build also works on older phones
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export function previewRule(pages) {
  if (pages <= 5) return { count: 1, share: pages === 1 ? 0.25 : pages === 2 ? 0.35 : 0.5 }
  return { count: pages < 12 ? 1 : pages < 20 ? 2 : 3, share: 1 }
}

// Page 1 is usually a cover, so longer files start from page 2
export const defaultPages = pages => Array.from({ length: previewRule(pages).count }, (_, i) => pages <= 2 ? 1 : i + 2)

export const openPdf = async file => pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise

export async function makePreview(pdf, number) {
  const { share } = previewRule(pdf.numPages)
  const page = await pdf.getPage(number)
  const size = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: Math.min(900 / size.width, 1200 / size.height) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport }).promise
  page.cleanup()

  if (share < 1) hideBelow(canvas, ctx, share)
  stamp(canvas, ctx, share)

  const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.8))
  if (!blob) throw new Error('Could not make the preview')
  return { number, blob, url: URL.createObjectURL(blob) }
}

// Shrinks the hidden part to a few dots and stretches it back. The words are
// really gone, not just covered up.
function hideBelow(canvas, ctx, share) {
  const top = Math.round(canvas.height * share)
  const rest = canvas.height - top
  const tiny = document.createElement('canvas')
  tiny.width = 14
  tiny.height = Math.max(4, Math.round(14 * rest / canvas.width))
  const small = tiny.getContext('2d')
  small.imageSmoothingQuality = 'high'
  small.drawImage(canvas, 0, top, canvas.width, rest, 0, 0, tiny.width, tiny.height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(tiny, 0, top, canvas.width, rest)
  const fade = ctx.createLinearGradient(0, top, 0, canvas.height)
  fade.addColorStop(0, 'rgba(210,209,196,.35)')
  fade.addColorStop(1, 'rgba(210,209,196,.95)')
  ctx.fillStyle = fade
  ctx.fillRect(0, top, canvas.width, rest)
}

function stamp(canvas, ctx, share) {
  const { width, height } = canvas
  const seen = height * share
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, width, seen)
  ctx.clip()
  ctx.font = `700 ${Math.round(width / 8)}px 'Archivo Condensed', sans-serif`
  ctx.fillStyle = 'rgba(13,50,71,.12)'
  ctx.textAlign = 'center'
  const gap = width * 0.36
  for (let y = gap / 2; y < seen + gap; y += gap) {
    ctx.save()
    ctx.translate(width / 2, y)
    ctx.rotate(-0.32)
    ctx.fillText('PREVIEW', 0, 0)
    ctx.restore()
  }
  ctx.restore()

  if (share === 1) return
  const text = 'The rest is in the full download'
  ctx.font = `700 ${Math.round(width / 26)}px 'Archivo', sans-serif`
  const box = ctx.measureText(text).width + width / 14
  const tall = width / 13
  const y = seen + (height - seen) / 2
  ctx.fillStyle = '#0D3247'
  ctx.fillRect((width - box) / 2, y - tall / 2, box, tall)
  ctx.fillStyle = '#FDFB54'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, width / 2, y + 2)
}
