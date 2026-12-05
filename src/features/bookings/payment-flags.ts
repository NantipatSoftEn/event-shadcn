import { isOverdue, refundDue, summarize } from '@/features/booking/payment'
import type { BookingWithDetails } from '@/features/events/data/types'

export type MoneyFlags = {
  paid: number
  remaining: number
  minAmount: number
  minPercent: number | null
  /** past the event's "pay in full by" date and not fully paid */
  overdue: boolean
  /** baht to give back: the excess, or everything on a cancelled / expired booking */
  refund: number
  /** money counted but the booking could not go on (hold ran out / bad slips) */
  stranded: boolean
  /** waiting for its first money (nothing paid, not confirmed): whole days since it was made */
  unpaidDays: number | null
}

const UNPAID: BookingWithDetails['status'][] = ['pending_payment', 'rejected']
const DAY = 24 * 60 * 60 * 1000

/** Whole days a booking has waited for its first payment; null once anything is paid. */
export function unpaidDaysOf(
  b: Pick<
    BookingWithDetails,
    'status' | 'paid_amount' | 'total_amount' | 'created_at'
  >,
  now = new Date()
): number | null {
  if (!UNPAID.includes(b.status)) return null
  if (Number(b.paid_amount ?? 0) > 0 || b.total_amount <= 0) return null
  return Math.max(
    0,
    Math.floor((now.getTime() - new Date(b.created_at).getTime()) / DAY)
  )
}

export function moneyOf(b: BookingWithDetails, now = new Date()): MoneyFlags {
  const pct = b.event?.installment_min_percent ?? null
  const paid = Number(b.paid_amount ?? 0)
  const s = summarize(b.total_amount, paid, pct)
  return {
    paid: s.paid,
    remaining: s.remaining,
    minAmount: s.minAmount,
    minPercent: pct,
    overdue: isOverdue(
      b.event?.installment_due_at,
      b.status,
      paid,
      b.total_amount,
      now
    ),
    refund: refundDue(b.status, paid, b.total_amount),
    stranded: b.payment_flag === 'stranded',
    unpaidDays: unpaidDaysOf(b, now),
  }
}

export type MoneyFilter = 'unpaid' | 'overdue' | 'refund' | 'stranded'

export const moneyFilterLabel: Record<MoneyFilter, string> = {
  unpaid: 'ยังไม่ชำระ',
  overdue: 'เกินกำหนดชำระ',
  refund: 'ต้องคืนเงิน',
  stranded: 'มีเงินค้าง',
}

export function matchesMoneyFilter(m: MoneyFlags, f: MoneyFilter | undefined) {
  if (!f) return true
  if (f === 'unpaid') return m.unpaidDays != null
  if (f === 'overdue') return m.overdue
  if (f === 'refund') return m.refund > 0
  return m.stranded
}
