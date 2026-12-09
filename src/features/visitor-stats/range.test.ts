import { describe, expect, it } from 'vitest'
import { addDays, bkkDay, daysIn, presetRange, queryArgs } from './range'

describe('visitor stats ranges (Thai time)', () => {
  it('uses the Thai calendar day', () => {
    // 18:30 UTC on the 8th is 01:30 on the 9th in Thailand
    expect(bkkDay(new Date('2026-12-08T18:30:00Z'))).toBe('2026-12-09')
    expect(bkkDay(new Date('2026-12-08T16:59:00Z'))).toBe('2026-12-08')
  })

  it('builds presets ending today', () => {
    const now = new Date('2026-12-09T10:00:00Z')
    expect(presetRange('today', now)).toEqual({
      from: '2026-12-09',
      to: '2026-12-09',
    })
    expect(presetRange('7d', now)).toEqual({
      from: '2026-12-03',
      to: '2026-12-09',
    })
    expect(daysIn(presetRange('30d', now).from, '2026-12-09')).toBe(30)
  })

  it('crosses month ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('queries hourly for 1-2 days, daily otherwise', () => {
    expect(queryArgs({ from: '2026-12-09', to: '2026-12-09' })).toEqual({
      p_from: '2026-12-09T00:00:00+07:00',
      p_to: '2026-12-10T00:00:00+07:00',
      p_bucket: 'hour',
    })
    expect(queryArgs({ from: '2026-12-08', to: '2026-12-09' }).p_bucket).toBe(
      'hour'
    )
    expect(queryArgs({ from: '2026-12-07', to: '2026-12-09' }).p_bucket).toBe(
      'day'
    )
  })
})
