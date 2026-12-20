// A minimal PDF writer: one JPEG picture per page, filling the page. Thai text is drawn on a
// canvas first (the browser shapes it correctly), so the PDF needs no embedded fonts.

type PdfPage = { jpeg: Uint8Array; width: number; height: number }

/** A4 landscape in points */
const A4_LANDSCAPE = { w: 841.89, h: 595.28 }

export function jpegPagesToPdf(
  pages: PdfPage[],
  size = A4_LANDSCAPE
): Uint8Array {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const push = (c: Uint8Array | string) => {
    const b = typeof c === 'string' ? enc.encode(c) : c
    chunks.push(b)
    length += b.length
  }
  // objects: 1 catalog, 2 pages, then per page: page, content, image
  const pageObj = (i: number) => 3 + i * 3
  const objCount = 2 + pages.length * 3
  const begin = (n: number) => {
    offsets[n] = length
    push(`${n} 0 obj\n`)
  }

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  begin(1)
  push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  begin(2)
  push(
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>\nendobj\n`
  )
  const w = size.w.toFixed(2)
  const h = size.h.toFixed(2)
  pages.forEach((p, i) => {
    const n = pageObj(i)
    begin(n)
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im${i} ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>\nendobj\n`
    )
    const content = `q ${w} 0 0 ${h} 0 0 cm /Im${i} Do Q`
    begin(n + 1)
    push(
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`
    )
    begin(n + 2)
    push(
      `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`
    )
    push(p.jpeg)
    push('\nendstream\nendobj\n')
  })

  const xref = length
  push(`xref\n0 ${objCount + 1}\n0000000000 65535 f \n`)
  for (let n = 1; n <= objCount; n++)
    push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`)
  push(
    `trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  )

  const out = new Uint8Array(length)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}
