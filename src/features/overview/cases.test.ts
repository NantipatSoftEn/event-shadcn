import { describe, expect, it } from 'vitest'
import { type CaseBooking, confirmCases } from './cases'

const bk = (p: Partial<CaseBooking> & { id: string }): CaseBooking => ({
  event_id: 'e',
  booking_no: 'MC' + p.id,
  shop_name: null,
  customer_name: 'c',
  status: 'confirmed',
  subtotal_amount: 3000,
  discount_amount: 0,
  is_free: false,
  total_amount: 3000,
  power_fee: 0,
  paid_amount: 0,
  ...p,
})

describe('confirmCases', () => {
  it('sorts confirmed bookings into cases', () => {
    const rows = confirmCases(
      [
        bk({ id: 'full', paid_amount: 3000 }),
        bk({ id: 'free', is_free: true, total_amount: 0 }),
        bk({ id: 'part', paid_amount: 1000 }),
        bk({ id: 'rej' }),
        bk({ id: 'none' }),
        bk({ id: 'pending', status: 'pending_payment' }),
      ],
      [
        {
          id: 's',
          booking_id: 'rej',
          status: 'rejected',
          reviewed_by: null,
          verify_status: 'failed',
        },
      ]
    )
    expect(rows.map((r) => [r.booking.id, r.case, r.left])).toEqual([
      ['full', 'paid_full', 0],
      ['free', 'free', 0],
      ['part', 'partial', 2000],
      ['rej', 'slip_rejected', 3000],
      ['none', 'no_slip', 3000],
    ])
  })
})
