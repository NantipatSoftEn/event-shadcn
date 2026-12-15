// Turns the live booking plan (an <svg>) into a PNG staff can send to customers,
// with a header (event name, time of the snapshot, free/booked counts) and a legend.

export type PlanImageText = {
  title: string
  /** e.g. "ข้อมูล ณ 15 ธ.ค. 2569 20:30" */
  subtitle: string
  /** e.g. "ว่าง 40 · จองแล้ว 20" */
  summary: string
  legend: { color: string; label: string; faded?: boolean }[]
}

const SCALE = 2 // plan units → image pixels, sharp enough to zoom on a phone
const MAX_SIDE = 6000 // browsers refuse bigger canvases
const PAD = 48

/** Read a URL into a data: URL so the image can be drawn without tainting the canvas. */
async function toDataUrl(url: string): Promise<string | null> {
  if (url.startsWith('data:')) return url
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise((resolve) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result as string)
      r.onerror = () => resolve(null)
      r.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('plan image failed to load'))
    img.src = src
  })
}

/** A copy of the plan without on-screen state: no zone dimming, no picked tables, logos inlined. */
async function cleanCopy(svg: SVGSVGElement, w: number, h: number) {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', String(w))
  copy.setAttribute('height', String(h))
  copy.style.fontFamily =
    getComputedStyle(svg).fontFamily || 'Sarabun, sans-serif'
  copy.querySelectorAll<SVGElement>('[data-plan-item]').forEach((el) => {
    el.style.opacity = el.dataset.planItem === 'booked' ? '0.45' : '1'
  })
  copy.querySelectorAll('[data-pick-mark]').forEach((el) => el.remove())
  copy.querySelectorAll('[data-picked]').forEach((el) => {
    el.setAttribute('stroke', 'transparent')
  })
  copy.querySelectorAll('title').forEach((el) => el.remove())
  const images = [...copy.querySelectorAll('image')]
  await Promise.all(
    images.map(async (img) => {
      const href = img.getAttribute('href')
      const data = href ? await toDataUrl(href) : null
      if (data) img.setAttribute('href', data)
      else img.remove()
    })
  )
  return new XMLSerializer().serializeToString(copy)
}

export async function renderPlanPng(
  svg: SVGSVGElement,
  text: PlanImageText
): Promise<Blob> {
  const [, , vw, vh] = (svg.getAttribute('viewBox') ?? '0 0 0 0')
    .split(/\s+/)
    .map(Number)
  const scale = Math.min(SCALE, MAX_SIDE / Math.max(vw, vh, 1))
  const planW = Math.round(vw * scale)
  const planH = Math.round(vh * scale)

  const markup = await cleanCopy(svg, planW, planH)
  const url = URL.createObjectURL(
    new Blob([markup], { type: 'image/svg+xml;charset=utf-8' })
  )
  let plan: HTMLImageElement
  try {
    plan = await loadImage(url)
  } finally {
    URL.revokeObjectURL(url)
  }

  const font = getComputedStyle(document.body).fontFamily || 'sans-serif'
  await document.fonts?.ready
  const width = Math.max(planW + PAD * 2, 900)
  const headH = 175
  const legendH = 70
  const height = headH + planH + legendH + PAD
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  // header
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#18181b'
  ctx.font = `700 44px ${font}`
  ctx.fillText(text.title, PAD, PAD + 30, width - PAD * 2)
  ctx.fillStyle = '#52525b'
  ctx.font = `400 26px ${font}`
  ctx.fillText(
    `${text.subtitle} · ${text.summary}`,
    PAD,
    PAD + 80,
    width - PAD * 2
  )

  // plan, on a light dotted frame like the page
  const px = Math.round((width - planW) / 2)
  const py = headH
  ctx.fillStyle = '#fafafa'
  ctx.strokeStyle = '#e4e4e7'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(px - 8, py - 8, planW + 16, planH + 16, 16)
  ctx.fill()
  ctx.stroke()
  ctx.drawImage(plan, px, py, planW, planH)

  // legend
  let x = PAD
  const ly = py + planH + 50
  ctx.font = `400 26px ${font}`
  for (const item of text.legend) {
    ctx.globalAlpha = item.faded ? 0.45 : 1
    ctx.fillStyle = item.color
    ctx.beginPath()
    ctx.roundRect(x, ly - 22, 28, 28, 6)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#3f3f46'
    ctx.fillText(item.label, x + 38, ly)
    x += 38 + ctx.measureText(item.label).width + 36
  }

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('no png'))),
      'image/png'
    )
  )
}

/** Phones: open the share sheet (LINE, Messenger…). Computers: download the file. */
export async function shareOrDownload(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: 'image/png' })
  const phone = window.matchMedia('(pointer: coarse)').matches
  if (phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      // the person closed the share sheet: nothing to do
      if ((e as Error).name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
