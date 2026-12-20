// The registration sheet "ใบลงทะเบียนร้านค้า · รับป้ายร้าน" as PDF, laid out like the paper one
// (Army 2026-12-21). Two kinds:
//  - blank: a paper backup to fill in by hand on one day (time, sign tick and signature empty)
//  - summary: filled from the check-ins (name, phone, time of each day, sign)
// Pages are drawn on a canvas (Thai shapes correctly there) and put in a PDF as pictures.
import { type DayKey, dayLabel, dayShort, TRIAL, timeOf } from './days'
import { jpegPagesToPdf } from './pdf'
import type { Checkin, CheckinRow } from './rows'

type SheetEvent = {
  name: string
  venue: string | null
  logoUrl: string | null
  /** '19–20 ธันวาคม 2569' */
  dates: string | null
}

type Kind = { kind: 'blank'; day: DayKey } | { kind: 'summary'; days: DayKey[] }

const W = 2339
const H = 1654
const M = 70
const ROWS_PER_PAGE = 14
const RED = '#c0392b'
const RED_SOFT = '#fbeaea'
const INK = '#1f1f1f'
const MUTED = '#6b6b6b'
const GRID = '#cfcfcf'
const FONT = 'Sarabun, "Noto Sans Thai", Tahoma, sans-serif'

type Col = {
  title: string
  w: number
  align?: CanvasTextAlign
  cell: (r: CheckinRow, ctx: Cell) => void
}
type Cell = {
  x: number
  y: number
  w: number
  h: number
  c: CanvasRenderingContext2D
}

function text(
  { c, x, y, w, h }: Cell,
  s: string,
  o: {
    size?: number
    weight?: number
    color?: string
    align?: CanvasTextAlign
  } = {}
) {
  if (!s) return
  let size = o.size ?? 30
  const weight = o.weight ?? 500
  c.font = `${weight} ${size}px ${FONT}`
  while (size > 16 && c.measureText(s).width > w - 20) {
    size -= 1
    c.font = `${weight} ${size}px ${FONT}`
  }
  c.fillStyle = o.color ?? INK
  c.textBaseline = 'middle'
  const align = o.align ?? 'left'
  c.textAlign = align
  const tx =
    align === 'center' ? x + w / 2 : align === 'right' ? x + w - 10 : x + 12
  c.fillText(s, tx, y + h / 2)
}

function box(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  ticked: boolean
) {
  c.strokeStyle = INK
  c.lineWidth = 3
  c.strokeRect(x, y, s, s)
  if (!ticked) return
  c.strokeStyle = '#1b7f3b'
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(x + s * 0.18, y + s * 0.55)
  c.lineTo(x + s * 0.42, y + s * 0.8)
  c.lineTo(x + s * 0.85, y + s * 0.2)
  c.stroke()
}

function signCell(cell: Cell, ticked: boolean, note = '') {
  const s = 30
  const bx = cell.x + 16
  box(cell.c, bx, cell.y + (cell.h - s) / 2, s, ticked)
  text(
    { ...cell, x: bx + s - 4, w: cell.w - s - 16 },
    `ป้ายร้าน${note ? ` ${note}` : ''}`,
    { size: 26 }
  )
}

const latest = (r: CheckinRow, days: DayKey[]): Checkin | null =>
  days
    .map((d) => r.byDay.get(d))
    .filter((c): c is Checkin => !!c)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0] ?? null

function columns(k: Kind, logos: Map<string, ImageBitmap>): Col[] {
  const base: Col[] = [
    {
      title: 'ลำดับ',
      w: 90,
      align: 'center',
      cell: (r, x) => text(x, String(r.no), { align: 'center', color: MUTED }),
    },
    {
      title: 'เลขโต๊ะ',
      w: 250,
      cell: (r, x) =>
        text(x, r.codesText || '-', { weight: 800, color: RED, size: 32 }),
    },
    {
      title: 'โลโก้',
      w: 120,
      align: 'center',
      cell: (r, { c, x, y, w, h }) => {
        const img = r.booking.logo_path
          ? logos.get(r.booking.logo_path)
          : undefined
        if (!img) return
        const s = Math.min(w, h) - 16
        const ratio = Math.min(s / img.width, s / img.height)
        const iw = img.width * ratio
        const ih = img.height * ratio
        c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
      },
    },
    {
      title: 'ชื่อร้าน',
      w: 380,
      cell: (r, x) => text(x, r.name, { weight: 700, size: 32 }),
    },
    {
      title: 'จำนวนโต๊ะ',
      w: 130,
      align: 'center',
      cell: (r, x) =>
        text(x, String(r.codes.length || '-'), { align: 'center' }),
    },
  ]
  if (k.kind === 'blank')
    return [
      ...base,
      { title: 'ชื่อผู้ลงทะเบียน', w: 330, cell: () => undefined },
      { title: 'เบอร์โทร', w: 270, cell: () => undefined },
      { title: 'เวลา', w: 150, cell: () => undefined },
      { title: 'รับแล้ว', w: 200, cell: (_r, x) => signCell(x, false) },
      { title: 'ลายเซ็น', w: 280, cell: () => undefined },
    ]

  const days = k.days
  const timeW = days.length > 2 ? 120 : 150
  return [
    ...base,
    {
      title: 'ชื่อผู้ลงทะเบียน',
      w: 330,
      cell: (r, x) => text(x, latest(r, days)?.registrant_name ?? ''),
    },
    {
      title: 'เบอร์โทร',
      w: 250,
      cell: (r, x) => text(x, latest(r, days)?.registrant_phone ?? ''),
    },
    ...days.map<Col>((d) => ({
      title: days.length > 1 ? `เวลา ${dayShort(d)}` : 'เวลา',
      w: timeW,
      align: 'center',
      cell: (r, x) => {
        const c = r.byDay.get(d)
        text(x, c ? timeOf(c.checked_in_at) : '–', {
          align: 'center',
          weight: c ? 700 : 400,
          color: c ? INK : '#b0b0b0',
        })
      },
    })),
    {
      title: 'รับแล้ว',
      w: 250,
      cell: (r, x) =>
        signCell(
          x,
          !!r.signDay,
          r.signDay && days.length > 1 ? `(${dayShort(r.signDay)})` : ''
        ),
    },
    {
      title: 'ลงชื่อ',
      w: 200,
      cell: (r, x) => {
        const c = latest(r, days)
        text(x, c ? (c.method === 'scan' ? '✓ สแกน QR' : '✓ เช็คอินมือ') : '', {
          color: '#1b7f3b',
          size: 26,
          weight: 700,
        })
      },
    },
  ]
}

async function loadBitmap(url: string): Promise<ImageBitmap | null> {
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) return null
    return await createImageBitmap(await res.blob())
  } catch {
    return null
  }
}

function drawPage(
  c: CanvasRenderingContext2D,
  o: {
    event: SheetEvent
    kind: Kind
    cols: Col[]
    rows: CheckinRow[]
    page: number
    pages: number
    eventLogo: ImageBitmap | null
    stats: string
  }
) {
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, W, H)

  // header: logo, title, event line
  let tx = M
  if (o.eventLogo) {
    const s = 130
    const r = Math.min(s / o.eventLogo.width, s / o.eventLogo.height)
    c.drawImage(
      o.eventLogo,
      M,
      M - 10,
      o.eventLogo.width * r,
      o.eventLogo.height * r
    )
    tx = M + o.eventLogo.width * r + 30
  }
  const titleCell = { c, x: tx - 12, y: M - 20, w: W - tx - M - 400, h: 80 }
  text(titleCell, 'ใบลงทะเบียนร้านค้า · รับป้ายร้าน', {
    size: 60,
    weight: 800,
    color: RED,
  })
  const sub = [o.event.name, o.event.dates, o.event.venue]
    .filter(Boolean)
    .join(' · ')
  text({ ...titleCell, y: M + 52, h: 54 }, sub, { size: 34, weight: 600 })

  // right side: which day / kind
  const right = { c, x: W - M - 520, y: M - 20, w: 520, h: 64 }
  const label =
    o.kind.kind === 'blank'
      ? o.kind.day === TRIAL
        ? 'วันทดลอง'
        : `วันที่ ${dayLabel(o.kind.day)}`
      : o.kind.days.includes(TRIAL)
        ? 'สรุปวันทดลอง'
        : `สรุปการเช็คอิน ${o.kind.days.map(dayShort).join(', ')}`
  text(right, label, { size: 36, weight: 700, align: 'right' })
  text({ ...right, y: M + 46, h: 54 }, o.stats, {
    size: 28,
    align: 'right',
    color: MUTED,
  })

  // red rule like the paper sheet
  const top = M + 130
  c.fillStyle = RED
  c.fillRect(M, top, W - 2 * M, 6)

  // table
  const tableW = W - 2 * M
  const sum = o.cols.reduce((n, col) => n + col.w, 0)
  const ws = o.cols.map((col) => (col.w / sum) * tableW)
  const headH = 72
  const rowH = 82
  let y = top + 24
  let x = M
  c.fillStyle = RED
  c.fillRect(M, y, tableW, headH)
  o.cols.forEach((col, i) => {
    text({ c, x, y, w: ws[i], h: headH }, col.title, {
      color: '#ffffff',
      weight: 700,
      size: 30,
      align: col.align === 'center' ? 'center' : 'left',
    })
    x += ws[i]
  })
  y += headH
  for (let i = 0; i < ROWS_PER_PAGE; i++) {
    const r = o.rows[i]
    if (i % 2 === 1) {
      c.fillStyle = RED_SOFT
      c.fillRect(M, y, tableW, rowH)
    }
    x = M
    o.cols.forEach((col, j) => {
      if (r) col.cell(r, { c, x, y, w: ws[j], h: rowH })
      x += ws[j]
    })
    y += rowH
  }
  // grid
  c.strokeStyle = GRID
  c.lineWidth = 2
  const tableTop = top + 24
  for (let i = 0; i <= ROWS_PER_PAGE; i++) {
    const ly = tableTop + headH + i * rowH
    c.beginPath()
    c.moveTo(M, ly)
    c.lineTo(M + tableW, ly)
    c.stroke()
  }
  x = M
  for (let j = 0; j <= o.cols.length; j++) {
    c.beginPath()
    c.moveTo(x, tableTop)
    c.lineTo(x, y)
    c.stroke()
    x += ws[j] ?? 0
  }

  // footer
  const foot = { c, x: M, y: H - M - 50, w: W - 2 * M - 300, h: 50 }
  text(
    foot,
    'กรุณาตรวจสอบเลขโต๊ะและโลโก้ให้ถูกต้องก่อนรับป้าย · หากข้อมูลไม่ตรง แจ้งเจ้าหน้าที่ที่กองอำนวยการ',
    { size: 26, color: MUTED }
  )
  text({ ...foot, x: W - M - 300, w: 300 }, `หน้า ${o.page}/${o.pages}`, {
    size: 26,
    color: MUTED,
    align: 'right',
  })
}

/** Builds the PDF and returns it as a Blob. */
export async function buildSheetPdf(o: {
  event: SheetEvent
  kind: Kind
  rows: CheckinRow[]
  logoUrls: Map<string, string>
}): Promise<Blob> {
  await Promise.all(
    ['500', '600', '700', '800'].map((w) =>
      document.fonts?.load(`${w} 30px Sarabun`).catch(() => undefined)
    )
  )
  const logos = new Map<string, ImageBitmap>()
  const paths = [
    ...new Set(
      o.rows.map((r) => r.booking.logo_path).filter((p): p is string => !!p)
    ),
  ]
  for (let i = 0; i < paths.length; i += 6)
    await Promise.all(
      paths.slice(i, i + 6).map(async (p) => {
        const url = o.logoUrls.get(p)
        const bmp = url ? await loadBitmap(url) : null
        if (bmp) logos.set(p, bmp)
      })
    )
  const eventLogo = o.event.logoUrl ? await loadBitmap(o.event.logoUrl) : null
  const cols = columns(o.kind, logos)

  const days = o.kind.kind === 'blank' ? [o.kind.day] : o.kind.days
  const came = o.rows.filter((r) => days.some((d) => r.byDay.has(d))).length
  const signs = o.rows.filter((r) => r.signDay).length
  const stats =
    o.kind.kind === 'blank'
      ? `ร้านค้า ${o.rows.length} ร้าน`
      : `มาแล้ว ${came}/${o.rows.length} ร้าน · รับป้าย ${signs}`

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const pageCount = Math.max(1, Math.ceil(o.rows.length / ROWS_PER_PAGE))
  const pages = []
  for (let p = 0; p < pageCount; p++) {
    drawPage(ctx, {
      event: o.event,
      kind: o.kind,
      cols,
      rows: o.rows.slice(p * ROWS_PER_PAGE, (p + 1) * ROWS_PER_PAGE),
      page: p + 1,
      pages: pageCount,
      eventLogo,
      stats,
    })
    const blob = await new Promise<Blob>((res, rej) =>
      canvas.toBlob(
        (b) => (b ? res(b) : rej(new Error('toBlob'))),
        'image/jpeg',
        0.9
      )
    )
    pages.push({
      jpeg: new Uint8Array(await blob.arrayBuffer()),
      width: W,
      height: H,
    })
  }
  const pdf = jpegPagesToPdf(pages)
  return new Blob([pdf as BlobPart], { type: 'application/pdf' })
}
