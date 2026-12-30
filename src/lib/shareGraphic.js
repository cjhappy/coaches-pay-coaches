// Draws the branded image a seller can post. Everything happens in the
// browser, so nothing is uploaded.
export const SIZES = {
  post: { label: 'Instagram post', width: 1080, height: 1350 },
  story: { label: 'Instagram story', width: 1080, height: 1920 },
  wide: { label: 'X or Facebook', width: 1600, height: 900 },
}
const NAVY = '#0D3247', TILE = '#163f57', YELLOW = '#FDFB54', WHITE = '#ffffff', OFF = '#e9e8e0'
const SUB = 'Archivo, Arial, sans-serif'

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not load ' + src))
    img.src = src
  })
}

// Wraps by word, and splits a word only if it can't fit on a line by itself
function wrap(ctx, text, maxWidth) {
  const lines = []
  let line = ''
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (line && ctx.measureText(line + ' ' + word).width > maxWidth) { lines.push(line); line = '' }
    while (ctx.measureText(word).width > maxWidth) {
      let cut = word.length - 1
      while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > maxWidth) cut--
      lines.push(word.slice(0, cut))
      word = word.slice(cut)
    }
    line = line ? line + ' ' + word : word
  }
  if (line) lines.push(line)
  return lines
}

// The largest type that fits the space
function fitTitle(ctx, text, maxWidth, maxHeight, largest) {
  for (let size = largest; ; size -= 4) {
    ctx.font = `${size}px Anton, Impact, sans-serif`
    const lines = wrap(ctx, text, maxWidth)
    if (size <= 36 || lines.length * size * 1.16 <= maxHeight) return { size, lines }
  }
}

export async function drawShareGraphic(listing, sellerName, sizeKey) {
  const { width: W, height: H } = SIZES[sizeKey]
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  await Promise.all(['80px Anton', '700 40px Archivo'].map(f => document.fonts.load(f))).catch(() => {})
  // The extra text on the address avoids a saved copy that can't be drawn
  const thumbUrl = listing.thumbnail_url && listing.thumbnail_url + (listing.thumbnail_url.includes('?') ? '&' : '?') + 'share=1'
  const [logo, thumb, play] = await Promise.all([
    loadImage('/cpc-logo-secondary.svg'),
    thumbUrl ? loadImage(thumbUrl).catch(() => null) : null,
    loadImage('/cpc-icon-play.svg'),
  ])

  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)

  const wide = sizeKey === 'wide'
  const M = wide ? 90 : 84
  const top = sizeKey === 'story' ? 250 : M // phones cover the top and bottom of a story
  const bottom = H - (sizeKey === 'story' ? 270 : M)
  const logoW = wide ? 430 : 520, logoH = logoW * 0.12125
  const footerTop = bottom - logoH

  // Artwork: the whole image, never cropped, on a yellow block
  const area = wide
    ? { x: M, y: M, w: 640, h: H - M * 2 }
    : { x: M, y: top, w: W - M * 2, h: (footerTop - top) * 0.5 }
  const shift = 20
  const art = { w: area.w - shift, h: area.h - shift }
  const ratio = thumb ? thumb.width / thumb.height : art.w / art.h
  if (ratio > art.w / art.h) art.h = art.w / ratio
  else art.w = art.h * ratio
  const ax = area.x
  const ay = wide ? area.y + (area.h - art.h - shift) / 2 : area.y
  ctx.fillStyle = YELLOW
  ctx.fillRect(ax + shift, ay + shift, art.w, art.h)
  if (thumb) {
    ctx.drawImage(thumb, ax, ay, art.w, art.h)
  } else {
    ctx.fillStyle = TILE
    ctx.fillRect(ax, ay, art.w, art.h)
    const ph = Math.min(art.h * 0.72, art.w * 0.8), pw = ph * (462.35 / 536.11)
    ctx.drawImage(play, ax + (art.w - pw) / 2, ay + (art.h - ph) / 2, pw, ph)
  }

  // Words
  const x = wide ? M + 640 + 70 : M
  const textW = W - x - M
  let y = wide ? M + 10 : ay + art.h + shift + 62
  ctx.textBaseline = 'top'
  ctx.fillStyle = YELLOW
  ctx.font = '700 34px ' + SUB
  ctx.fillText(`${listing.sport}, ${listing.category}`, x, y, textW)
  y += 62

  const priceH = 84
  const titleSpace = footerTop - y - priceH - (wide ? 150 : 110)
  const { size, lines } = fitTitle(ctx, listing.title.toUpperCase(), textW, titleSpace, wide ? 104 : 116)
  ctx.fillStyle = WHITE
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * 1.16))
  y += lines.length * size * 1.16 + 34

  const price = Number(listing.price) === 0 ? 'FREE' : '$' + Number(listing.price).toFixed(2)
  ctx.font = '700 54px ' + SUB
  const priceW = ctx.measureText(price).width + 44
  ctx.fillStyle = YELLOW
  ctx.fillRect(x, y, priceW, priceH)
  ctx.fillStyle = NAVY
  ctx.textBaseline = 'middle'
  ctx.fillText(price, x + 22, y + priceH / 2 + 4)
  if (sellerName) {
    ctx.fillStyle = OFF
    ctx.font = '600 36px ' + SUB
    ctx.fillText('by ' + sellerName, x + priceW + 26, y + priceH / 2 + 2, textW - priceW - 26)
  }

  ctx.drawImage(logo, x, footerTop, logoW, logoH)

  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not make the image')), 'image/png'))
}
