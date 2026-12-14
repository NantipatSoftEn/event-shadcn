import { describe, expect, it } from 'vitest'
import { byDay, monthBounds, monthGrid, shiftMonth } from './month'

describe('calendar month', () => {
  it('bounds and shifting', () => {
    expect(monthBounds('2026-12')).toEqual({
      first: '2026-12-01',
      next: '2027-01-01',
    })
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
  it('grid starts on Sunday', () => {
    const g = monthGrid('2026-12') // 1 Dec 2026 is a Tuesday
    expect(g[0]).toEqual([
      null,
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ])
    expect(g.flat().filter(Boolean)).toHaveLength(31)
    expect(g.every((w) => w.length === 7)).toBe(true)
  })
  it('groups by Thai day', () => {
    const m = byDay(
      [{ at: '2026-12-13T16:59:00Z' }, { at: '2026-12-13T17:00:00Z' }],
      (r) => r.at
    )
    expect([...m.keys()]).toEqual(['2026-12-13', '2026-12-14'])
  })
})
