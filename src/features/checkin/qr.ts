// The shop's check-in QR: a link to /admin/checkin?t=<bookings.checkin_token>, so a phone camera
// opens the back office straight on that shop, and the in-page scanner reads the token from it.
// The same link is in the confirmation email (supabase/functions/send-booking-email/checkin.ts).
import QRCode from 'qrcode'

export const checkinLink = (token: string, origin = window.location.origin) =>
  `${origin.replace(/\/+$/, '')}/admin/checkin?t=${encodeURIComponent(token)}`

/** The token in a scanned text: a check-in link, or a bare token. null = not a check-in QR. */
export function tokenFromScan(text: string): string | null {
  const s = text.trim()
  if (/^[a-f0-9]{16,64}$/i.test(s)) return s.toLowerCase()
  try {
    const u = new URL(s)
    if (!u.pathname.replace(/\/+$/, '').endsWith('/admin/checkin')) return null
    const t = u.searchParams.get('t')?.trim()
    return t && /^[a-f0-9]{16,64}$/i.test(t) ? t.toLowerCase() : null
  } catch {
    return null
  }
}

export const qrDataUrl = (token: string, width = 480) =>
  QRCode.toDataURL(checkinLink(token), {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
  })

/** PNG with the QR and, under it, the shop name, table codes and booking no. */
export async function qrCardPng(opts: {
  token: string
  name: string
  codes: string
  bookingNo: string
}): Promise<Blob> {
  const W = 600
  const qr = await loadImage(await qrDataUrl(opts.token, 520))
  await document.fonts?.load('700 32px Sarabun').catch(() => undefined)
  const c = document.createElement('canvas')
  c.width = W
  c.height = 790
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#c8102e'
  ctx.fillRect(0, 0, W, 64)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 28px Sarabun, sans-serif'
  ctx.fillText('QR เช็คอินร้านค้า', W / 2, 33)
  ctx.drawImage(qr, 40, 76, 520, 520)
  ctx.fillStyle = '#111111'
  fitText(ctx, opts.name, W - 40, 36, 700)
  ctx.fillText(opts.name, W / 2, 630)
  ctx.fillStyle = '#c8102e'
  fitText(ctx, opts.codes || '-', W - 40, 32, 800)
  ctx.fillText(opts.codes || '-', W / 2, 682)
  ctx.fillStyle = '#555555'
  ctx.font = '500 24px Sarabun, sans-serif'
  ctx.fillText(opts.bookingNo, W / 2, 732)
  return await new Promise<Blob>((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png')
  )
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  size: number,
  weight: number
) {
  let s = size
  ctx.font = `${weight} ${s}px Sarabun, sans-serif`
  while (s > 14 && ctx.measureText(text).width > maxW) {
    s -= 1
    ctx.font = `${weight} ${s}px Sarabun, sans-serif`
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => res(img)
    img.onerror = () => rej(new Error(`load ${src.slice(0, 40)}`))
    img.src = src
  })
}

/** File name part: keeps Thai/letters/digits, drops what file systems refuse. */
export const safeName = (s: string) =>
  s
    .replace(/[\\/:*?"<>|\n\r\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
