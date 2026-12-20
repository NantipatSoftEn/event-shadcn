import { describe, expect, it } from 'vitest'
import { checkinLink, safeName, tokenFromScan } from './qr'

describe('check-in QR', () => {
  const tok = 'a1b2c3d4e5f60718293a4b5c6d7e8f90'
  it('reads the token from a link or a bare token', () => {
    expect(tokenFromScan(checkinLink(tok, 'https://event.impiko.com/'))).toBe(
      tok
    )
    expect(tokenFromScan(` ${tok.toUpperCase()} `)).toBe(tok)
  })
  it('refuses other QR codes', () => {
    expect(tokenFromScan('https://line.me/ti/g2/abc')).toBeNull()
    expect(tokenFromScan('https://x.com/admin/checkin?t=nothex!')).toBeNull()
    expect(tokenFromScan('hello')).toBeNull()
  })
  it('makes safe file names', () => {
    expect(safeName('ร้าน A/B: "C"')).toBe('ร้าน A B C')
  })
})
