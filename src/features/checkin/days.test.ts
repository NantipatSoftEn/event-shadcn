import { describe, expect, it } from 'vitest'
import { dayKeyOf, dayShort, defaultDay, eventDays, TRIAL } from './days'

describe('check-in days', () => {
  it('uses Bangkok dates', () => {
    // 19 Dec 2026 23:30 in Bangkok is still the 19th there
    expect(dayKeyOf('2026-12-19T16:30:00Z')).toBe('2026-12-19')
    expect(dayKeyOf('2026-12-19T17:30:00Z')).toBe('2026-12-20')
  })

  it('lists every day of the event', () => {
    expect(eventDays('2026-12-19T05:00:00Z', '2026-12-20T15:00:00Z')).toEqual([
      '2026-12-19',
      '2026-12-20',
    ])
    expect(eventDays('2026-12-19T05:00:00Z', null)).toEqual(['2026-12-19'])
    expect(eventDays(null, null)).toEqual([])
    expect(eventDays('2026-12-30T05:00:00Z', '2027-01-01T05:00:00Z')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ])
  })

  it('starts on today during the event, else on the trial day', () => {
    const days = ['2026-12-19', '2026-12-20']
    expect(defaultDay(days, new Date('2026-12-20T03:00:00Z'))).toBe(
      '2026-12-20'
    )
    expect(defaultDay(days, new Date('2026-12-21T03:00:00Z'))).toBe(TRIAL)
  })

  it('labels days', () => {
    expect(dayShort(TRIAL)).toBe('ทดลอง')
    expect(dayShort('2026-12-19')).toContain('19')
  })
})
