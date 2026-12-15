import { describe, expect, it } from 'vitest'
import {
  type LedgerRow,
  type MoneyBooking,
  addMoney,
  moneyStats,
  slipIsAuto,
  splitIncome,
} from './money'

const bk = (p: Partial<MoneyBooking> & { id: string }): MoneyBooking => ({
  status: 'confirmed',
  subtotal_amount: 0,
  discount_amount: 0,
  is_free: false,
  total_amount: 0,
  power_fee: 0,
  paid_amount: 0,
  ...p,
})

const pay = (
  p: Partial<LedgerRow> & { id: string; booking_id: string }
): LedgerRow => ({
  kind: 'slip',
  amount: 0,
  slip_id: null,
  voids_id: null,
  source: 'slip2go',
  ...p,
})

describe('splitIncome', () => {
  it('splits table and power fee', () => {
    expect(
      splitIncome({ subtotal_amount: 3500, discount_amount: 0, power_fee: 500 })
    ).toEqual({
      tableIncome: 3000,
      powerIncome: 500,
    })
  })
  it('takes the discount off the table fee first', () => {
    expect(
      splitIncome({
        subtotal_amount: 3500,
        discount_amount: 1000,
        power_fee: 500,
      })
    ).toEqual({
      tableIncome: 2000,
      powerIncome: 500,
    })
  })
  it('then off the power fee', () => {
    expect(
      splitIncome({
        subtotal_amount: 3500,
        discount_amount: 3200,
        power_fee: 500,
      })
    ).toEqual({
      tableIncome: 0,
      powerIncome: 300,
    })
  })
  it('free booking earns nothing', () => {
    expect(
      splitIncome({
        subtotal_amount: 3500,
        discount_amount: 3500,
        power_fee: 500,
      })
    ).toEqual({
      tableIncome: 0,
      powerIncome: 0,
    })
  })
})

describe('slipIsAuto', () => {
  const r = pay({ id: 'p', booking_id: 'b', source: 'backfill', slip_id: 's' })
  it('trusts the ledger source', () => {
    expect(slipIsAuto({ ...r, source: 'slip2go' }, undefined)).toBe(true)
    expect(slipIsAuto({ ...r, source: 'admin' }, undefined)).toBe(false)
  })
  it('backfill falls back to the slip', () => {
    expect(
      slipIsAuto(r, { id: 's', reviewed_by: null, verify_status: 'passed' })
    ).toBe(true)
    expect(
      slipIsAuto(r, { id: 's', reviewed_by: 'u', verify_status: 'passed' })
    ).toBe(false)
  })
})

describe('moneyStats', () => {
  const bookings = [
    bk({
      id: 'a',
      confirmed_via: 'admin',
      subtotal_amount: 3500,
      total_amount: 3500,
      power_fee: 500,
      paid_amount: 3500,
    }),
    bk({
      id: 'free',
      confirmed_via: 'free',
      subtotal_amount: 2000,
      discount_amount: 2000,
      is_free: true,
    }),
    bk({
      id: 'disc',
      status: 'partially_paid',
      subtotal_amount: 4500,
      discount_amount: 1500,
      total_amount: 3000,
      power_fee: 500,
      paid_amount: 1500,
    }),
    bk({
      id: 'gone',
      status: 'cancelled',
      subtotal_amount: 1500,
      total_amount: 1500,
      paid_amount: 1000,
    }),
    bk({
      id: 'over',
      subtotal_amount: 1500,
      total_amount: 1500,
      paid_amount: 1700,
    }),
  ]
  const tables = new Map([
    ['a', 2],
    ['free', 1],
    ['disc', 3],
    ['gone', 1],
  ])
  const ledger: LedgerRow[] = [
    pay({
      id: '1',
      booking_id: 'a',
      amount: 3500,
      source: 'slip2go',
      slip_id: 's1',
    }),
    pay({
      id: '2',
      booking_id: 'disc',
      amount: 1500,
      source: 'admin',
      slip_id: 's2',
    }),
    pay({
      id: '3',
      booking_id: 'gone',
      amount: 1000,
      kind: 'cash',
      source: 'admin',
    }),
    pay({
      id: '4',
      booking_id: 'over',
      amount: 1700,
      source: 'slip2go',
      slip_id: 's3',
    }),
    pay({
      id: '5',
      booking_id: 'over',
      amount: 99,
      source: 'admin',
      slip_id: 's4',
    }),
    pay({
      id: '6',
      booking_id: 'over',
      amount: 99,
      kind: 'void',
      voids_id: '5',
      source: 'admin',
    }),
    pay({
      id: '7',
      booking_id: 'a',
      amount: 200,
      kind: 'refund',
      source: 'admin',
    }),
    pay({ id: '8', booking_id: 'other-event', amount: 9999 }),
  ]
  const m = moneyStats(bookings, tables, ledger, new Map())

  it('counts shops', () => {
    expect(m.shopsConfirmed).toBe(3)
    expect(m.shopsOwing).toBe(1)
  })
  it('free and discounted tables', () => {
    expect(m.free).toEqual({ shops: 1, tables: 1, value: 2000 })
    expect(m.discounted).toEqual({ shops: 1, tables: 3, value: 1500 })
  })
  it('splits confirmed income only', () => {
    expect(m.tableIncome).toBe(3000 + 1500)
    expect(m.powerIncome).toBe(500)
  })
  it('money in and out', () => {
    expect(m.received).toBe(3500 + 1500 + 1000 + 1700)
    expect(m.refunded).toBe(200)
    expect(m.outstanding).toBe(1500)
    expect(m.refundDue).toBe(1000 + 200)
  })
  it('slips by who confirmed them, skipping voided ones', () => {
    // a: Slip2Go slip but an admin confirmed the booking -> admin
    expect(m.slipsAuto).toBe(1)
    expect(m.slipsAdmin).toBe(2)
  })
  it('confirmed bookings by who confirmed them', () => {
    expect(m.bookingsAdmin).toBe(1)
    expect(m.bookingsAuto).toBe(1)
  })
  it('counts every slip of these bookings', () => {
    const slips = new Map(
      (
        [
          ['s1', 'a', 'approved'],
          ['s2', 'disc', 'rejected'],
          ['s3', 'over', 'pending'],
          ['s9', 'other-event', 'approved'],
        ] as const
      ).map(([id, booking_id, status]) => [
        id,
        { id, booking_id, status, reviewed_by: null, verify_status: null },
      ])
    )
    const x = moneyStats(bookings, tables, ledger, slips)
    expect(x.slipsTotal).toBe(3)
    expect(x.slipsRejected).toBe(1)
    expect(x.slipsPending).toBe(1)
  })
  it('adds events together', () => {
    const t = addMoney([m, m])
    expect(t.free).toEqual({ shops: 2, tables: 2, value: 4000 })
    expect(t.received).toBe(m.received * 2)
  })
})
