// Pure rules for the "ส่งแบบประเมิน" dialog: each booking's status for one survey, and which
// bookings to send (one per customer email). No React, so it is unit tested.
import type { SurveyInvite } from './api'

export type InviteStatus =
  | 'answered'
  | 'sent'
  | 'failed'
  | 'not_sent'
  | 'no_email'

export const INVITE_STATUS_LABEL: Record<InviteStatus, string> = {
  answered: 'ตอบแล้ว',
  sent: 'ส่งแล้ว ยังไม่ตอบ',
  failed: 'ส่งไม่สำเร็จ',
  not_sent: 'ยังไม่ส่ง',
  no_email: 'ไม่มีอีเมล',
}

export const emailKey = (email: string | null | undefined) =>
  email?.trim().toLowerCase() || null

export type BookingLike = { id: string; email: string | null }

export type BookingInviteRow<B extends BookingLike> = {
  booking: B
  key: string | null
  invite: SurveyInvite | null
  status: InviteStatus
}

/** Status of each booking for one survey's invites. */
export function inviteRows<B extends BookingLike>(
  bookings: B[],
  invites: SurveyInvite[]
): BookingInviteRow<B>[] {
  const byKey = new Map(invites.map((i) => [i.email_key, i]))
  return bookings.map((booking) => {
    const key = emailKey(booking.email)
    const invite = key ? (byKey.get(key) ?? null) : null
    let status: InviteStatus
    if (!key) status = 'no_email'
    else if (invite?.responded_at) status = 'answered'
    else if (invite?.sent_at) status = 'sent'
    else if (invite?.last_status === 'failed') status = 'failed'
    else status = 'not_sent'
    return { booking, key, invite, status }
  })
}

/** Selected booking ids -> one booking per customer email (no-email bookings dropped). */
export function oneBookingPerEmail<B extends BookingLike>(
  rows: BookingInviteRow<B>[],
  selected: Set<string>
): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const r of rows) {
    if (!selected.has(r.booking.id) || !r.key || seen.has(r.key)) continue
    seen.add(r.key)
    out.push(r.booking.id)
  }
  return out
}

/** Split into batches of n. */
export function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n))
  return out
}
