import { describe, expect, it } from 'vitest'
import { codesLabel, lineupCards, type LineupBooking } from './lineup'

const b = (
  id: string,
  codes: (string | null)[],
  extra: Partial<LineupBooking> = {}
): LineupBooking => ({
  id,
  booking_no: id,
  shop_name: `shop ${id}`,
  customer_name: `cust ${id}`,
  logo_path: null,
  booking_tables: codes.map((code) => ({ table: code ? { code } : null })),
  ...extra,
})

describe('lineupCards', () => {
  it('sorts codes inside a card and cards by their first code', () => {
    const cards = lineupCards([
      b('1', ['S24', 'B01']),
      b('2', ['A10']),
      b('3', ['A02']),
      b('4', ['S02', 'C02', 'S01']),
    ])
    expect(cards.map((c) => c.codes)).toEqual([
      ['A02'],
      ['A10'],
      ['B01', 'S24'],
      ['C02', 'S01', 'S02'],
    ])
  })

  it('falls back to the customer name and drops bookings with no tables', () => {
    const cards = lineupCards([
      b('1', ['A01'], { shop_name: '  ' }),
      b('2', []),
      b('3', [null]),
    ])
    expect(cards).toHaveLength(1)
    expect(cards[0].name).toBe('cust 1')
  })

  it('joins codes with a dot', () => {
    expect(codesLabel(['C02', 'S01', 'S02'])).toBe('C02 • S01 • S02')
  })
})
