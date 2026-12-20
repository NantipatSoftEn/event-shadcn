import { describe, expect, it } from 'vitest'
import { TRIAL } from './days'
import {
  type Checkin,
  type CheckinBooking,
  checkinRows,
  checkinStats,
  codesText,
  matches,
} from './rows'

const booking = (
  id: string,
  codes: string[],
  over: Partial<CheckinBooking> = {}
): CheckinBooking => ({
  id,
  booking_no: `MC-${id}`,
  shop_name: `Shop ${id}`,
  customer_name: `Owner ${id}`,
  phone: '0812345678',
  logo_path: null,
  checkin_token: `tok-${id}`,
  booking_tables: codes.map((code) => ({ table: { code } })),
  ...over,
})

const checkin = (
  booking_id: string,
  day: string,
  over: Partial<Checkin> = {}
): Checkin => ({
  id: `${booking_id}-${day}`,
  booking_id,
  event_id: 'e',
  day,
  registrant_name: null,
  registrant_phone: null,
  sign_received: false,
  method: 'scan',
  checked_in_at: `${day === TRIAL ? '2026-12-21' : day}T04:00:00Z`,
  checked_in_by: 'a@b.c',
  updated_at: '2026-12-21T04:00:00Z',
  updated_by: null,
  ...over,
})

describe('codesText', () => {
  it('writes runs as ranges like the paper sheet', () => {
    expect(codesText(['S37', 'S38', 'S39'])).toBe('S37–S39')
    expect(codesText(['S40', 'S41'])).toBe('S40 · S41')
    expect(codesText(['S55', 'S56', 'V03'])).toBe('S55 · S56 · V03')
    expect(codesText(['A1', 'A2', 'A3', 'A5'])).toBe('A1–A3 · A5')
    expect(codesText([])).toBe('')
  })
})

describe('checkinRows', () => {
  const bookings = [
    booking('b', ['S10']),
    booking('a', ['S02', 'S01']),
    booking('c', []),
  ]

  it('orders by first table code and numbers the rows', () => {
    const rows = checkinRows(bookings, [], '2026-12-19')
    expect(rows.map((r) => [r.no, r.booking.id])).toEqual([
      [1, 'a'],
      [2, 'b'],
      [3, 'c'],
    ])
    expect(rows[0].codesText).toBe('S01 · S02')
  })

  it('picks the day and the sign day', () => {
    const list = [
      checkin('a', '2026-12-19', { sign_received: true }),
      checkin('a', '2026-12-20'),
      checkin('b', TRIAL, { sign_received: true }),
    ]
    const day2 = checkinRows(bookings, list, '2026-12-20')
    const a = day2.find((r) => r.booking.id === 'a')!
    expect(a.checkin?.day).toBe('2026-12-20')
    expect(a.signDay).toBe('2026-12-19')
    // a trial sign does not count on real days, and the other way round
    expect(day2.find((r) => r.booking.id === 'b')!.signDay).toBeNull()
    const trial = checkinRows(bookings, list, TRIAL)
    expect(trial.find((r) => r.booking.id === 'b')!.signDay).toBe(TRIAL)
    expect(trial.find((r) => r.booking.id === 'a')!.signDay).toBeNull()
    expect(checkinStats(day2)).toEqual({ total: 3, came: 1, signs: 1 })
  })

  it('searches', () => {
    const [a] = checkinRows(bookings, [], TRIAL)
    expect(matches(a, 's02')).toBe(true)
    expect(matches(a, 'owner a')).toBe(true)
    expect(matches(a, 'zzz')).toBe(false)
  })
})
