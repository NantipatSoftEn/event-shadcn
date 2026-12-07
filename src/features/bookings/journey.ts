import { nextStatus } from '@/features/booking/payment'
import { baht, paymentKindLabel } from '@/features/events/data/constants'
import { confirmedBy } from './confirmed-by'
import type {
  Booking,
  BookingPayment,
  BookingStatus,
  BookingWithDetails,
} from '@/features/events/data/types'

/**
 * One thing that happened to a booking. `to` is set when it moved the booking
 * to another status; events without `to` are notes along the way (an email, a
 * Slip2Go result).
 */
export type JourneyEvent = {
  at: string
  title: string
  detail?: string
  to?: BookingStatus
  /** the time is a best guess (the booking's last change), not recorded for this step */
  approx?: boolean
  tone?: 'good' | 'bad' | 'info'
}

export type Journey = {
  events: JourneyEvent[]
  /** the statuses in the order the booking went through them (a status can repeat) */
  path: BookingStatus[]
  /** every status change, as from -> to pairs, in order */
  moves: { from: BookingStatus; to: BookingStatus }[]
}

type JourneyBooking = Pick<
  BookingWithDetails,
  | 'status'
  | 'created_at'
  | 'total_amount'
  | 'confirmed_at'
  | 'confirmation_email_status'
  | 'confirmation_email_sent_at'
  | 'payment_slips'
  | 'booking_payments'
  | 'is_free'
  | 'event'
> & {
  updated_at?: string | null
  received_email_sent_at?: string | null
  confirmed_via?: Booking['confirmed_via']
  confirmed_by_email?: string | null
}

const ts = (s: string) => new Date(s).getTime()

/** How a ledger line moves the paid total (a void undoes the line it points at). */
function effect(e: BookingPayment, byId: Map<string, BookingPayment>): number {
  if (e.kind === 'slip' || e.kind === 'cash') return Number(e.amount)
  if (e.kind === 'refund') return -Number(e.amount)
  const target = e.voids_id ? byId.get(e.voids_id) : undefined
  return target ? -effect(target, byId) : 0
}

/**
 * Rebuild the path a booking took from what the database keeps: its slips,
 * its payment ledger and its timestamps. There is no status log, so the
 * statuses in between are worked out the same way the server decides them.
 */
export function buildJourney(b: JourneyBooking): Journey {
  // order: tie-break within the same instant; paid: running total after a ledger line
  const raw: { e: JourneyEvent; order: number; paid?: number }[] = []
  const add = (e: JourneyEvent, order = 0, paid?: number) =>
    raw.push({ e, order, paid })

  add({ at: b.created_at, title: 'ลูกค้าจองโต๊ะ', to: 'pending_payment' })

  if (b.received_email_sent_at)
    add({
      at: b.received_email_sent_at,
      title: 'ส่งอีเมลรับการจอง',
      detail: 'แจ้งลิงก์ชำระเงิน',
      tone: 'info',
    })

  for (const s of b.payment_slips) {
    const byAdmin = s.added_by != null
    const amount = s.amount ?? s.verified_amount
    add(
      {
        at: s.created_at,
        title: byAdmin ? 'แอดมินเพิ่มสลิป' : 'ลูกค้าส่งสลิป',
        detail: amount != null ? baht(amount) : undefined,
        to: byAdmin ? undefined : 'awaiting_review',
      },
      1
    )
    if (s.verified_at && s.verify_status && s.verify_status !== 'checking') {
      const v = s.verify_status
      add(
        {
          at: s.verified_at,
          title:
            v === 'passed'
              ? 'Slip2Go ตรวจผ่าน'
              : v === 'failed'
                ? 'Slip2Go ตรวจไม่ผ่าน'
                : 'Slip2Go ตรวจไม่ได้',
          detail: v === 'passed' ? undefined : (s.verify_message ?? undefined),
          tone: v === 'passed' ? 'good' : 'bad',
        },
        2
      )
    }
    if (s.status === 'rejected') {
      const at = s.reviewed_at ?? s.verified_at ?? s.created_at
      if (s.reviewed_by) {
        add(
          {
            at,
            title: 'แอดมินปฏิเสธสลิป',
            detail: s.reject_reason ?? undefined,
            to: 'rejected',
            tone: 'bad',
          },
          3
        )
      } else if (!byAdmin) {
        add(
          {
            at,
            title: 'สลิปถูกตีกลับอัตโนมัติ',
            detail: s.reject_reason ?? undefined,
            to: 'rejected',
            tone: 'bad',
          },
          3
        )
        add({ at, title: 'ให้ลูกค้าส่งสลิปใหม่', to: 'pending_payment' }, 4)
      }
    } else if (s.status === 'approved' && s.reviewed_by && s.reviewed_at) {
      add({ at: s.reviewed_at, title: 'แอดมินอนุมัติสลิป', tone: 'good' }, 3)
    }
  }

  // money: replay the ledger with the server's own rule for the status
  const byId = new Map(b.booking_payments.map((p) => [p.id, p]))
  const ledger = [...b.booking_payments].sort(
    (x, y) => ts(x.created_at) - ts(y.created_at)
  )
  let paid = 0
  for (const p of ledger) {
    paid += effect(p, byId)
    const sign = p.kind === 'refund' ? '-' : p.kind === 'void' ? '±' : '+'
    add(
      {
        at: p.created_at,
        title:
          p.kind === 'slip'
            ? 'นับยอดจากสลิป'
            : p.kind === 'void'
              ? 'ยกเลิกรายการเงิน'
              : `บันทึก${paymentKindLabel[p.kind]}`,
        detail: `${sign}${baht(p.amount)} · รวมจ่ายแล้ว ${baht(paid)}${p.note ? ` · ${p.note}` : ''}`,
        tone: p.kind === 'refund' || p.kind === 'void' ? 'bad' : 'good',
      },
      5,
      paid
    )
  }

  raw.sort((x, y) => ts(x.e.at) - ts(y.e.at) || x.order - y.order)

  // walk in time order, filling in what each money line did to the status
  const events: JourneyEvent[] = []
  let current: BookingStatus = 'pending_payment'
  let secured = false
  let confirmedSeen = false
  for (const { e, paid: paidHere } of raw) {
    if (paidHere != null) {
      const next = nextStatus({
        current,
        paid: paidHere,
        total: b.total_amount,
        minPercent: b.event?.installment_min_percent ?? null,
        secured,
        reviewOverpaid: false,
      })
      if (next !== current) e.to = next
    }
    if (e.to) {
      current = e.to
      if (current === 'partially_paid' || current === 'confirmed')
        secured = true
      if (current === 'confirmed') confirmedSeen = true
    }
    events.push(e)
  }

  // confirmed without money (free / discounted to nothing, or older data)
  if (b.confirmed_at && !confirmedSeen) {
    insertAt(events, {
      at: b.confirmed_at,
      title: b.is_free ? 'แอดมินให้ฟรี ยืนยันการจอง' : 'ยืนยันการจอง',
      to: 'confirmed',
      tone: 'good',
    })
  }

  if (b.confirmation_email_sent_at)
    insertAt(events, {
      at: b.confirmation_email_sent_at,
      title:
        b.confirmation_email_status === 'failed'
          ? 'ส่งอีเมลยืนยันไม่สำเร็จ'
          : 'ส่งอีเมลยืนยันการจอง',
      tone: b.confirmation_email_status === 'failed' ? 'bad' : 'info',
    })

  // the booking's status now is the last word: add the final step if the
  // records above did not reach it (cancelled, expired, a manual change)
  const last = lastStatus(events)
  if (last !== b.status) {
    const at = b.updated_at ?? events[events.length - 1].at
    events.push({
      at:
        ts(at) < ts(events[events.length - 1].at)
          ? events[events.length - 1].at
          : at,
      title: finalTitle[b.status],
      to: b.status,
      approx: true,
      tone:
        b.status === 'cancelled' ||
        b.status === 'expired' ||
        b.status === 'rejected'
          ? 'bad'
          : undefined,
    })
  }

  const path: BookingStatus[] = []
  const moves: Journey['moves'] = []
  for (const e of events) {
    if (!e.to) continue
    const prev = path[path.length - 1]
    if (prev === e.to) {
      e.to = undefined
      continue
    }
    if (prev) moves.push({ from: prev, to: e.to })
    path.push(e.to)
  }

  // say who / what confirmed it on the step that reached confirmed (the last one)
  const who =
    b.confirmed_via !== undefined
      ? confirmedBy({
          status: b.status,
          confirmed_via: b.confirmed_via,
          confirmed_by_email: b.confirmed_by_email ?? null,
        })
      : null
  if (who) {
    const step = [...events].reverse().find((e) => e.to === 'confirmed')
    if (step)
      step.detail = step.detail ? `${step.detail} · ${who.label}` : who.label
  }
  return { events, path, moves }
}

const finalTitle: Record<BookingStatus, string> = {
  pending_payment: 'กลับมารอชำระเงิน',
  awaiting_review: 'รอตรวจสลิป',
  partially_paid: 'ชำระบางส่วน',
  confirmed: 'ยืนยันการจอง',
  rejected: 'สลิปไม่ผ่าน',
  cancelled: 'ยกเลิกการจอง',
  expired: 'หมดเวลาจอง',
}

function lastStatus(events: JourneyEvent[]): BookingStatus {
  for (let i = events.length - 1; i >= 0; i--) {
    const to = events[i].to
    if (to) return to
  }
  return 'pending_payment'
}

/** Put an event in time order (after anything at the same instant). */
function insertAt(events: JourneyEvent[], e: JourneyEvent) {
  const i = events.findIndex((x) => ts(x.at) > ts(e.at))
  if (i === -1) events.push(e)
  else events.splice(i, 0, e)
}
