import { describe, expect, it } from 'vitest'
import { discountAfterChange, parseDiscount } from './discount'

describe('parseDiscount', () => {
  it('reads whole baht up to the full price', () => {
    expect(parseDiscount('1,000', 3000)).toEqual({ amount: 1000, error: null })
    expect(parseDiscount('', 3000)).toEqual({ amount: 0, error: null })
    expect(parseDiscount('3000', 3000).error).toBeNull()
  })

  it('refuses negative, fractional and too-large discounts', () => {
    expect(parseDiscount('-5', 3000).error).toMatch('จำนวนเต็ม')
    expect(parseDiscount('10.5', 3000).error).toMatch('จำนวนเต็ม')
    expect(parseDiscount('abc', 3000).error).toMatch('จำนวนเต็ม')
    expect(parseDiscount('3001', 3000).error).toMatch('เกินราคาเต็ม')
  })
})

describe('discountAfterChange', () => {
  it('keeps a free booking free at the new price', () => {
    expect(discountAfterChange(5000, 3000, true)).toBe(5000)
    expect(discountAfterChange(1000, 3000, true)).toBe(1000)
  })

  it('keeps a baht discount, capped at the new price', () => {
    expect(discountAfterChange(5000, 500, false)).toBe(500)
    expect(discountAfterChange(300, 500, false)).toBe(300)
  })
})
