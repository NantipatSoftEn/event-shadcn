import { describe, expect, it } from 'vitest'
import { jpegPagesToPdf } from './pdf'

describe('jpegPagesToPdf', () => {
  it('writes a PDF with one page per picture and a valid xref', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const pdf = jpegPagesToPdf([
      { jpeg, width: 10, height: 7 },
      { jpeg, width: 10, height: 7 },
    ])
    const text = new TextDecoder('latin1').decode(pdf)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text).toContain('/Count 2')
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    // every xref offset points at "<n> 0 obj"
    const start = Number(/startxref\n(\d+)/.exec(text)![1])
    const rows = text
      .slice(start)
      .split('\n')
      .slice(3, 3 + 8)
    rows.forEach((r, i) => {
      const off = Number(r.slice(0, 10))
      expect(text.slice(off, off + 10)).toContain(`${i + 1} 0 obj`)
    })
  })
})
