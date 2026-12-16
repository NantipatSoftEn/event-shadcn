// Draws the vendor lineup grid (logo cards + table codes) on a transparent PNG,
// so it can be laid over any poster background.
import { codesLabel, type LineupCard } from './lineup'

export const CARD = {
  w: 300,
  /** logo area height */
  logo: 280,
  label: 58,
  gap: 26,
  radius: 20,
  border: 5,
  inset: 8,
  colors: {
    card: '#ffffff',
    border: '#e9c46a',
    label: '#9b1b1e',
    labelText: '#ffffff',
    name: '#27272a',
  },
}

const MAX_CANVAS = 8000

async function loadBitmap(url: string): Promise<ImageBitmap | null> {
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) return null
    return await createImageBitmap(await res.blob())
  } catch {
    return null
  }
}

/** Shrink the font until the text fits the width. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  size: number,
  min: number,
  font: string,
  weight = 700
) {
  let s = size
  ctx.font = `${weight} ${s}px ${font}`
  while (s > min && ctx.measureText(text).width > maxW) {
    s -= 1
    ctx.font = `${weight} ${s}px ${font}`
  }
  return s
}

/** Break a shop name into at most 3 lines that fit the width. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  // Thai has no spaces between words: fall back to breaking by character
  const parts = text.includes(' ') ? text.split(/(\s+)/) : [...text]
  const lines: string[] = []
  let line = ''
  for (const p of parts) {
    const next = line + p
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line.trim())
      line = p.trimStart()
    } else line = next
  }
  if (line.trim()) lines.push(line.trim())
  if (lines.length > 3) {
    const kept = lines.slice(0, 3)
    kept[2] = kept[2].replace(/.$/, '…')
    return kept
  }
  return lines
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  card: LineupCard,
  logo: ImageBitmap | null,
  font: string
) {
  const { w, logo: lh, label, radius, border, inset, colors } = CARD
  const h = lh + label

  // gold frame + white card
  ctx.fillStyle = colors.border
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fill()
  ctx.fillStyle = colors.card
  ctx.beginPath()
  ctx.roundRect(
    x + border,
    y + border,
    w - border * 2,
    h - border * 2,
    radius - border
  )
  ctx.fill()

  // logo area
  const ax = x + inset
  const ay = y + inset
  const aw = w - inset * 2
  const ah = lh - inset
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(ax, ay, aw, ah, [radius - inset, radius - inset, 0, 0])
  ctx.clip()
  if (logo) {
    const s = Math.min(aw / logo.width, ah / logo.height)
    const dw = logo.width * s
    const dh = logo.height * s
    ctx.drawImage(logo, ax + (aw - dw) / 2, ay + (ah - dh) / 2, dw, dh)
  } else {
    ctx.fillStyle = colors.name
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 34px ${font}`
    const lines = wrap(ctx, card.name, aw - 32)
    const lineH = 44
    const top = ay + ah / 2 - ((lines.length - 1) * lineH) / 2
    lines.forEach((l, i) =>
      ctx.fillText(l, ax + aw / 2, top + i * lineH, aw - 24)
    )
  }
  ctx.restore()

  // red strip with the table codes
  const ly = y + lh
  ctx.fillStyle = colors.label
  ctx.beginPath()
  ctx.roundRect(x + border, ly, w - border * 2, label - border, [
    0,
    0,
    radius - border,
    radius - border,
  ])
  ctx.fill()
  const text = codesLabel(card.codes)
  ctx.fillStyle = colors.labelText
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  fitFont(ctx, text, w - 36, 34, 16, font, 800)
  ctx.fillText(text, x + w / 2, ly + (label - border) / 2 + 1)
}

export async function renderLineupPng(
  cards: LineupCard[],
  logoUrls: Map<string, string>,
  columns: number
): Promise<Blob> {
  const cols = Math.max(1, Math.min(columns, cards.length || 1))
  const rows = Math.ceil(cards.length / cols)
  const { w, logo, label, gap } = CARD
  const h = logo + label
  let width = cols * w + (cols - 1) * gap
  let height = rows * h + (rows - 1) * gap
  const scale = Math.min(1, MAX_CANVAS / Math.max(width, height, 1))
  width = Math.round(width * scale)
  height = Math.round(height * scale)

  const bitmaps = await Promise.all(
    cards.map((c) => {
      const url = c.logoPath ? logoUrls.get(c.logoPath) : null
      return url ? loadBitmap(url) : Promise.resolve(null)
    })
  )

  await document.fonts?.ready
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif'
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, width)
  canvas.height = Math.max(1, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')
  ctx.scale(scale, scale)
  // transparent background: nothing is painted behind the cards

  cards.forEach((c, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    drawCard(ctx, col * (w + gap), row * (h + gap), c, bitmaps[i], font)
  })
  bitmaps.forEach((b) => b?.close())

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('no png'))),
      'image/png'
    )
  )
}
