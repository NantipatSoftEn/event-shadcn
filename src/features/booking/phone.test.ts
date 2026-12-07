import { describe, expect, it } from 'vitest'
import { isPhone } from './phone'

describe('isPhone', () => {
  it('takes Thai and international numbers', () => {
    expect(isPhone('0812345678')).toBe(true)
    expect(isPhone('021234567')).toBe(true)
    expect(isPhone('+8613812345678')).toBe(true)
    expect(isPhone('812345678')).toBe(false)
    expect(isPhone('+12')).toBe(false)
  })
})
