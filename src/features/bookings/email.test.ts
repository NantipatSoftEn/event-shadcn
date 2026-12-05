import { describe, expect, it } from 'vitest'
import { parseEmailInput } from './email'

describe('parseEmailInput', () => {
  it('trims a valid email', () => {
    expect(parseEmailInput('  a.b@shop.co.th ')).toEqual({
      ok: true,
      email: 'a.b@shop.co.th',
    })
  })

  it('treats blank as clearing the email', () => {
    expect(parseEmailInput('')).toEqual({ ok: true, email: null })
    expect(parseEmailInput('   ')).toEqual({ ok: true, email: null })
  })

  it.each(['abc', 'a@b', '@b.com', 'a@.com', 'a b@c.com', 'a@b.com x'])(
    'rejects %s',
    (s) => {
      expect(parseEmailInput(s).ok).toBe(false)
    }
  )
})
