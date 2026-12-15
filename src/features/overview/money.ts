import { refundDue } from '@/features/booking/payment'
import type { BookingStatus } from '@/features/events/data/types'

/** The booking columns the overview needs. */
export type MoneyBooking = {
  id: string
  status: BookingStatus
  subtotal_amount: number
  discount_amount: number
  is_free: boolean
  total_amount: number
  power_fee: number
  paid_amount: number | string
  confirmed_via?: 'admin' | 'slip2go' | 'free' | null
}

/** One row of the payment ledger (booking_payments). */
export type LedgerRow = {
  id: string
  booking_id: string
  kind: 'slip' | 'cash' | 'refund' | 'void'
  amount: number | string
  slip_id: string | null
  voids_id: string | null
  source: 'slip2go' | 'admin' | 'backfill'
}

/** The slip columns needed to tell an admin approval from an automatic one. */
export type SlipRow = {
  id: string
  booking_id?: string
  status?: 'pending' | 'approved' | 'rejected'
  reviewed_by: string | null
  verify_status: string | null
}

export type MoneyStats = {
  /** confirmed shops / shops that still owe money */
  shopsConfirmed: number
  shopsOwing: number
  /** bookings made free by an admin */
  free: { shops: number; tables: number; value: number }
  /** bookings given a baht discount (extra tables), not free */
  discounted: { shops: number; tables: number; value: number }
  /** confirmed income split; tableIncome + powerIncome = confirmed total */
  tableIncome: number
  powerIncome: number
  /** money: received (slips + cash), still to collect, given back, overpaid waiting for a refund */
  received: number
  outstanding: number
  refunded: number
  refundDue: number
  /** counted slips: confirmed by an admin (or in a booking an admin confirmed) / by Slip2Go on its own */
  slipsAdmin: number
  slipsAuto: number
  /** every slip sent for these bookings, and those Slip2Go / an admin turned down or not checked yet */
  slipsTotal: number
  slipsRejected: number
  slipsPending: number
  /** confirmed bookings: an admin pressed confirm / the system did (Slip2Go or nothing to pay) */
  bookingsAdmin: number
  bookingsAuto: number
}

/** Bookings that no longer hold tables. */
const GONE: BookingStatus[] = ['cancelled', 'expired']

const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * Split what a booking must pay into table fee and power fee.
 * The discount comes off the table fee first, then off the power fee.
 */
export function splitIncome(
  b: Pick<MoneyBooking, 'subtotal_amount' | 'discount_amount' | 'power_fee'>
) {
  const power = Math.max(0, Math.min(b.power_fee ?? 0, b.subtotal_amount))
  const tables = b.subtotal_amount - power
  const discount = Math.max(0, b.discount_amount)
  const tableIncome = Math.max(0, tables - discount)
  const powerIncome = Math.max(0, power - Math.max(0, discount - tables))
  return { tableIncome, powerIncome }
}

/**
 * Was a counted slip confirmed by Slip2Go on its own?
 * Ledger rows say so directly; rows copied in before the ledger existed
 * (backfill) fall back to the slip: nobody reviewed it and Slip2Go passed it.
 */
export function slipIsAuto(row: LedgerRow, slip: SlipRow | undefined) {
  if (row.source === 'slip2go') return true
  if (row.source === 'admin') return false
  return !!slip && slip.reviewed_by == null && slip.verify_status === 'passed'
}

export function moneyStats(
  bookings: MoneyBooking[],
  tableCount: Map<string, number>,
  ledger: LedgerRow[],
  slips: Map<string, SlipRow>
): MoneyStats {
  const s: MoneyStats = {
    shopsConfirmed: 0,
    shopsOwing: 0,
    free: { shops: 0, tables: 0, value: 0 },
    discounted: { shops: 0, tables: 0, value: 0 },
    tableIncome: 0,
    powerIncome: 0,
    received: 0,
    outstanding: 0,
    refunded: 0,
    refundDue: 0,
    slipsAdmin: 0,
    slipsAuto: 0,
    slipsTotal: 0,
    slipsRejected: 0,
    slipsPending: 0,
    bookingsAdmin: 0,
    bookingsAuto: 0,
  }
  const ids = new Set(bookings.map((b) => b.id))
  const byAdmin = new Set(
    bookings.filter((b) => b.confirmed_via === 'admin').map((b) => b.id)
  )

  for (const b of bookings) {
    const paid = Number(b.paid_amount ?? 0)
    s.refundDue += refundDue(b.status, paid, b.total_amount)
    if (GONE.includes(b.status)) continue

    const n = tableCount.get(b.id) ?? 0
    if (b.status === 'confirmed') {
      s.shopsConfirmed++
      if (b.confirmed_via === 'admin') s.bookingsAdmin++
      else if (b.confirmed_via) s.bookingsAuto++
      const { tableIncome, powerIncome } = splitIncome(b)
      s.tableIncome += tableIncome
      s.powerIncome += powerIncome
    }
    const left = Math.max(0, r2(b.total_amount - paid))
    if (left > 0) {
      s.shopsOwing++
      s.outstanding += left
    }
    if (b.is_free) {
      s.free.shops++
      s.free.tables += n
      s.free.value += b.subtotal_amount
    } else if (b.discount_amount > 0) {
      s.discounted.shops++
      s.discounted.tables += n
      s.discounted.value += b.discount_amount
    }
  }

  const voided = new Set(
    ledger.filter((p) => p.kind === 'void').map((p) => p.voids_id)
  )
  for (const p of ledger) {
    if (!ids.has(p.booking_id) || p.kind === 'void' || voided.has(p.id))
      continue
    const amount = Number(p.amount)
    if (p.kind === 'refund') s.refunded += amount
    else s.received += amount
    if (p.kind === 'slip') {
      // a slip in a booking an admin confirmed counts as the admin's
      if (
        !byAdmin.has(p.booking_id) &&
        slipIsAuto(p, p.slip_id ? slips.get(p.slip_id) : undefined)
      )
        s.slipsAuto++
      else s.slipsAdmin++
    }
  }

  for (const x of slips.values()) {
    if (!x.booking_id || !ids.has(x.booking_id)) continue
    s.slipsTotal++
    if (x.status === 'rejected') s.slipsRejected++
    else if (x.status === 'pending') s.slipsPending++
  }

  s.received = r2(s.received)
  s.outstanding = r2(s.outstanding)
  s.refunded = r2(s.refunded)
  s.refundDue = r2(s.refundDue)
  return s
}

/** Add up several events' stats for the totals row. */
export function addMoney(list: MoneyStats[]): MoneyStats {
  const z = moneyStats([], new Map(), [], new Map())
  for (const m of list) {
    for (const k of Object.keys(z) as (keyof MoneyStats)[]) {
      const v = m[k]
      if (typeof v === 'number') (z[k] as number) += v
      else {
        const t = z[k] as MoneyStats['free']
        t.shops += v.shops
        t.tables += v.tables
        t.value += v.value
      }
    }
  }
  z.received = r2(z.received)
  z.outstanding = r2(z.outstanding)
  z.refunded = r2(z.refunded)
  z.refundDue = r2(z.refundDue)
  return z
}
