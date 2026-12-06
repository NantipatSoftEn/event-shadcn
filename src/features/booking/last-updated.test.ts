import { describe, expect, it } from 'vitest'
import { agoText } from './last-updated'

describe('agoText', () => {
  it('says just now for the first few seconds', () => {
    expect(agoText(1000, 1000)).toBe('เมื่อสักครู่')
    expect(agoText(1000, 5999)).toBe('เมื่อสักครู่')
  })
  it('counts seconds, then minutes, then hours', () => {
    expect(agoText(0, 12_000)).toBe('เมื่อ 12 วินาทีที่แล้ว')
    expect(agoText(0, 3 * 60_000 + 30_000)).toBe('เมื่อ 3 นาทีที่แล้ว')
    expect(agoText(0, 2 * 3600_000 + 5)).toBe('เมื่อ 2 ชั่วโมงที่แล้ว')
  })
  it('never goes negative when clocks disagree', () => {
    expect(agoText(10_000, 0)).toBe('เมื่อสักครู่')
  })
})
