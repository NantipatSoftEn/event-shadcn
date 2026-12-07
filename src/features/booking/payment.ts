// Installment (ทยอยโอน) money rules, pure so they can be unit tested.
// The database applies the same rules in public.payment_next_status / installment_min_amount
// (supabase/migrations/20261206010000_installment_payments.sql, payment_next_status redefined in
// 20261206040000_no_slip_booking.sql): keep the two in step.
import { type Locale } from '@/lib/i18n/locales'
import { formatDateIn, moneyIn, type T, tTh } from '@/lib/i18n/translate'
import type { BookingStatus } from '@/features/events/data/types'

const ACTIVE: BookingStatus[] = [
  'pending_payment',
  'awaiting_review',
  'partially_paid',
  'confirmed',
  'rejected',
]

/** The least a booking must have paid to keep its tables. No installments: the whole total. */
export function minAmountOf(total: number, minPercent: number | null) {
  if (minPercent == null) return total
  return Math.ceil((total * minPercent) / 100)
}

/** The status the cumulative paid amount puts a booking in (mirror of payment_next_status). */
export function nextStatus(a: {
  current: BookingStatus
  paid: number
  total: number
  minPercent: number | null
  /** reached partially_paid or confirmed before: never drops below partially_paid */
  secured: boolean
  /** a Slip2Go slip paid more than the total: admins review it */
  reviewOverpaid: boolean
}): BookingStatus {
  const { current, paid, total, minPercent, secured, reviewOverpaid } = a
  if (!ACTIVE.includes(current)) return current
  if (reviewOverpaid && paid > total && current !== 'confirmed')
    return 'awaiting_review'
  // nothing to pay (free, or discounted down to what was paid) counts as paid in full
  if (paid >= total && (paid > 0 || total <= 0)) return 'confirmed'
  if (secured || current === 'partially_paid' || current === 'confirmed')
    return 'partially_paid'
  if (minPercent != null && paid > 0 && paid >= minAmountOf(total, minPercent))
    return 'partially_paid'
  if (paid > 0) return 'pending_payment'
  return current
}

export type LedgerEntry = {
  id: string
  kind: 'slip' | 'cash' | 'refund' | 'void'
  amount: number
  voids_id: string | null
}

/** Paid total from the ledger: slips and cash add, refunds subtract, voided entries count for nothing. */
export function paidFromLedger(entries: LedgerEntry[]) {
  const voided = new Set(
    entries.filter((e) => e.kind === 'void').map((e) => e.voids_id)
  )
  return entries.reduce((sum, e) => {
    if (e.kind === 'void' || voided.has(e.id)) return sum
    return sum + (e.kind === 'refund' ? -1 : 1) * Number(e.amount)
  }, 0)
}

export const voidedIds = (entries: LedgerEntry[]) =>
  new Set(
    entries
      .filter((e) => e.kind === 'void' && e.voids_id)
      .map((e) => e.voids_id!)
  )

export type PaymentSummary = {
  total: number
  paid: number
  /** still to pay, never below 0 */
  remaining: number
  minAmount: number
  minPercent: number | null
  /** more needed to reach the minimum, 0 once reached */
  shortOfMin: number
  /** paid more than the total: this much must be refunded */
  overpaid: number
}

export function summarize(
  total: number,
  paid: number,
  minPercent: number | null
): PaymentSummary {
  const minAmount = minAmountOf(total, minPercent)
  const p = round2(Number(paid))
  return {
    total,
    paid: p,
    remaining: Math.max(0, round2(total - p)),
    minAmount,
    minPercent,
    shortOfMin: Math.max(0, round2(minAmount - p)),
    overpaid: Math.max(0, round2(p - total)),
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Money that must go back to the customer: all of it on a dead booking, the excess otherwise. */
export function refundDue(status: BookingStatus, paid: number, total: number) {
  if (status === 'cancelled' || status === 'expired')
    return Math.max(0, round2(paid))
  return Math.max(0, round2(paid - total))
}

/** Past the event's "pay in full by" date and still not fully paid. */
export function isOverdue(
  dueAt: string | null | undefined,
  status: BookingStatus,
  paid: number,
  total: number,
  now = new Date()
) {
  if (!dueAt) return false
  if (
    !['pending_payment', 'awaiting_review', 'partially_paid'].includes(status)
  )
    return false
  return paid < total && new Date(dueAt).getTime() < now.getTime()
}

export type PayChoice = 'full' | 'partial'

/**
 * What the customer means to transfer now. Full: everything still owed. Partial: the typed amount,
 * which must be a positive number no larger than what is owed. Returns an error (Thai unless
 * another language's t is given) when not.
 */
export function plannedAmount(
  choice: PayChoice,
  typed: string,
  s: PaymentSummary,
  t: T = tTh,
  locale: Locale = 'th'
): { amount: number; error: string | null; belowMin: boolean } {
  if (choice === 'full')
    return { amount: s.remaining, error: null, belowMin: false }
  const n = Number(typed.replace(/,/g, ''))
  if (!typed.trim() || !Number.isFinite(n) || n <= 0)
    return { amount: 0, error: t('pay.err.enter'), belowMin: false }
  if (n > s.remaining)
    return {
      amount: n,
      error: t('pay.err.over', { amount: moneyIn(locale, s.remaining) }),
      belowMin: false,
    }
  return { amount: n, error: null, belowMin: n < s.shortOfMin }
}

export const payLink = (origin: string, token: string) =>
  `${origin.replace(/\/+$/, '')}/pay/${token}`

/** "15 ธ.ค. 2026 18:00 น." for due dates and hold times (Thai unless a locale is given). */
export const dueText = (
  iso: string | null | undefined,
  locale: Locale = 'th'
) => (iso ? formatDateIn(locale, iso, 'dateTime') : null)
