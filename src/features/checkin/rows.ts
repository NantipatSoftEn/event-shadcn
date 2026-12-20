// Rows of the check-in table and the registration sheet PDF: one per confirmed booking,
// ordered by table code like the paper sheet (Army 2026-12-21).
import { byCode } from '@/features/shop-lineup/lineup'
import { TRIAL, type DayKey } from './days'

export type CheckinBooking = {
  id: string
  booking_no: string
  shop_name: string | null
  customer_name: string
  phone: string
  logo_path: string | null
  checkin_token: string
  booking_tables: { table: { code: string } | null }[]
}

export type Checkin = {
  id: string
  booking_id: string
  event_id: string
  day: DayKey
  registrant_name: string | null
  registrant_phone: string | null
  sign_received: boolean
  method: 'scan' | 'manual'
  checked_in_at: string
  checked_in_by: string | null
  updated_at: string
  updated_by: string | null
}

export type CheckinRow = {
  /** 1, 2, 3 … in table order */
  no: number
  booking: CheckinBooking
  name: string
  codes: string[]
  /** 'S37–S39' / 'S40 · S41' */
  codesText: string
  /** this day's check-in */
  checkin: Checkin | null
  /** the day the sign was handed out (real days and trial counted apart), or null */
  signDay: DayKey | null
  /** check-ins by day */
  byDay: Map<DayKey, Checkin>
}

const splitCode = (c: string) => {
  const m = /^(.*?)(\d+)$/.exec(c)
  return m ? { prefix: m[1], n: Number(m[2]), width: m[2].length } : null
}

/** Runs of 3+ consecutive codes become 'S37–S39'; the rest are joined with ' · '. */
export function codesText(codes: string[]): string {
  const parts: string[] = []
  let i = 0
  while (i < codes.length) {
    const a = splitCode(codes[i])
    let j = i
    if (a) {
      while (j + 1 < codes.length) {
        const b = splitCode(codes[j + 1])
        if (!b || b.prefix !== a.prefix || b.n !== a.n + (j + 1 - i)) break
        j++
      }
    }
    if (j - i >= 2) parts.push(`${codes[i]}–${codes[j]}`)
    else for (let k = i; k <= j; k++) parts.push(codes[k])
    i = j + 1
  }
  return parts.join(' · ')
}

export function checkinRows(
  bookings: CheckinBooking[],
  checkins: Checkin[],
  day: DayKey
): CheckinRow[] {
  const byBooking = new Map<string, Checkin[]>()
  for (const c of checkins) {
    const list = byBooking.get(c.booking_id) ?? []
    list.push(c)
    byBooking.set(c.booking_id, list)
  }
  const trial = day === TRIAL
  return bookings
    .map((b) => {
      const codes = b.booking_tables
        .map((t) => t.table?.code?.trim())
        .filter((c): c is string => !!c)
        .sort(byCode)
      const mine = byBooking.get(b.id) ?? []
      const byDay = new Map(mine.map((c) => [c.day, c]))
      const signed = mine
        .filter((c) => c.sign_received && (c.day === TRIAL) === trial)
        .sort((x, y) => x.checked_in_at.localeCompare(y.checked_in_at))[0]
      return {
        no: 0,
        booking: b,
        name: b.shop_name?.trim() || b.customer_name.trim(),
        codes,
        codesText: codesText(codes),
        checkin: byDay.get(day) ?? null,
        signDay: signed?.day ?? null,
        byDay,
      }
    })
    .sort(
      (a, b) =>
        (a.codes.length ? 0 : 1) - (b.codes.length ? 0 : 1) ||
        (a.codes[0] && b.codes[0] ? byCode(a.codes[0], b.codes[0]) : 0) ||
        byCode(a.booking.booking_no, b.booking.booking_no)
    )
    .map((r, i) => ({ ...r, no: i + 1 }))
}

type CheckinStats = {
  total: number
  came: number
  signs: number
}

export const checkinStats = (rows: CheckinRow[]): CheckinStats => ({
  total: rows.length,
  came: rows.filter((r) => r.checkin).length,
  signs: rows.filter((r) => r.signDay).length,
})

/** Search by shop, booker, booking no, table code or phone. */
export function matches(r: CheckinRow, q: string) {
  const s = q.trim().toLowerCase()
  if (!s) return true
  return [
    r.name,
    r.booking.customer_name,
    r.booking.booking_no,
    r.booking.phone,
    r.checkin?.registrant_name ?? '',
    ...r.codes,
  ].some((x) => x.toLowerCase().includes(s))
}
