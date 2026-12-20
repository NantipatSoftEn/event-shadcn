import type { BookingStatus } from '@/features/events/data/types'

/** One booking as the customers page loads it. */
export type CustomerBooking = {
  id: string
  booking_no: string
  event_id: string
  customer_name: string
  phone: string
  email: string | null
  line_id: string | null
  shop_name: string | null
  product_category: string | null
  needs_power: boolean
  logo_path: string | null
  status: BookingStatus
  total_amount: number
  paid_amount: number | null
  created_at: string
  booking_tables: { table: { code: string } | null }[] | null
}

/** One customer = one shop name (trimmed, case and spacing ignored). */
export type Customer = {
  key: string
  shopName: string
  /** contact details from the shop's latest booking (latest active first) */
  contactName: string
  phone: string
  email: string | null
  lineId: string | null
  logoPath: string | null
  categories: string[]
  /** newest first */
  bookings: CustomerBooking[]
  eventIds: string[]
  /** other shops booked with the same phone number */
  sharedPhoneShops: string[]
  /** lower-cased text the search box looks through */
  searchText: string
  /** every phone number used, digits only */
  phoneDigits: string[]
}

/** Bookings that still count: the shop is (or will be) at the event. */
export const ACTIVE_STATUSES: BookingStatus[] = [
  'pending_payment',
  'awaiting_review',
  'partially_paid',
  'confirmed',
]

export const isActive = (s: BookingStatus) => ACTIVE_STATUSES.includes(s)

export const shopKey = (name: string | null | undefined) =>
  (name ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

export const digits = (s: string | null | undefined) =>
  (s ?? '').replace(/\D/g, '')

export const bookingCodes = (b: CustomerBooking) =>
  (b.booking_tables ?? [])
    .map((t) => t.table?.code)
    .filter((c): c is string => !!c)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

const uniq = <T>(xs: T[]) => [...new Set(xs)]

export function buildCustomers(rows: CustomerBooking[]): Customer[] {
  const groups = new Map<string, CustomerBooking[]>()
  for (const b of rows) {
    // a booking without a shop name falls back to the contact's name
    const key = shopKey(b.shop_name) || `@${shopKey(b.customer_name)}`
    const list = groups.get(key)
    if (list) list.push(b)
    else groups.set(key, [b])
  }

  const customers: Customer[] = [...groups].map(([key, list]) => {
    const bookings = [...list].sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    )
    const lead = bookings.find((b) => isActive(b.status)) ?? bookings[0]
    const pick = <K extends keyof CustomerBooking>(k: K) =>
      lead[k] || bookings.find((b) => b[k])?.[k] || null
    const shopName = (lead.shop_name ?? '').trim() || lead.customer_name.trim()
    return {
      key,
      shopName,
      contactName: lead.customer_name.trim(),
      phone: lead.phone,
      email: pick('email') as string | null,
      lineId: pick('line_id') as string | null,
      logoPath: (bookings.find((b) => b.logo_path)?.logo_path ?? null) as
        | string
        | null,
      categories: uniq(
        bookings.map((b) => b.product_category?.trim()).filter(Boolean)
      ) as string[],
      bookings,
      eventIds: uniq(bookings.map((b) => b.event_id)),
      sharedPhoneShops: [],
      phoneDigits: uniq(bookings.map((b) => digits(b.phone)).filter(Boolean)),
      searchText: bookings
        .flatMap((b) => [
          b.shop_name,
          b.customer_name,
          b.phone,
          b.email,
          b.line_id,
          b.booking_no,
          ...bookingCodes(b),
        ])
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    }
  })

  // phone number -> shops that used it
  const byPhone = new Map<string, Customer[]>()
  for (const c of customers)
    for (const p of c.phoneDigits) {
      const list = byPhone.get(p)
      if (list) list.push(c)
      else byPhone.set(p, [c])
    }
  for (const c of customers)
    c.sharedPhoneShops = uniq(
      c.phoneDigits.flatMap((p) =>
        (byPhone.get(p) ?? []).filter((o) => o !== c).map((o) => o.shopName)
      )
    )

  return customers.sort(byName)
}

export const byName = (a: Customer, b: Customer) =>
  a.shopName.localeCompare(b.shopName, 'th', { sensitivity: 'base' })

/** The bookings that count for a filter on one event (or every event). */
export const scoped = (c: Customer, eventId: string | null) =>
  eventId ? c.bookings.filter((b) => b.event_id === eventId) : c.bookings

export const isRepeat = (c: Customer) =>
  c.bookings.filter((b) => b.status !== 'expired').length > 1 ||
  c.eventIds.length > 1

export type YesNo = 'all' | 'yes' | 'no'

export type CustomerFilters = {
  q: string
  eventId: string | null
  category: string | null
  status: 'active' | 'inactive' | 'all'
  power: YesNo
  logo: YesNo
  repeat: YesNo
}

export const DEFAULT_FILTERS: CustomerFilters = {
  q: '',
  eventId: null,
  category: null,
  status: 'active',
  power: 'all',
  logo: 'all',
  repeat: 'all',
}

const yesNo = (f: YesNo, v: boolean) => f === 'all' || (f === 'yes' ? v : !v)

export function matchesSearch(c: Customer, q: string) {
  const text = q.trim().toLowerCase()
  if (!text) return true
  if (c.searchText.includes(text)) return true
  // phone typed with or without dashes / spaces
  const d = digits(text)
  return (
    d.length >= 3 &&
    d.length === text.replace(/[\s\-+()]/g, '').length &&
    c.phoneDigits.some((p) => p.includes(d))
  )
}

export function filterCustomers(list: Customer[], f: CustomerFilters) {
  return list.filter((c) => {
    const bookings = scoped(c, f.eventId)
    if (!bookings.length) return false
    const active = bookings.filter((b) => isActive(b.status))
    if (f.status === 'active' && !active.length) return false
    if (f.status === 'inactive' && active.length) return false
    if (
      f.category &&
      !bookings.some((b) => b.product_category?.trim() === f.category)
    )
      return false
    const counted = active.length ? active : bookings
    if (
      !yesNo(
        f.power,
        counted.some((b) => b.needs_power)
      )
    )
      return false
    if (!yesNo(f.logo, !!c.logoPath)) return false
    if (!yesNo(f.repeat, isRepeat(c))) return false
    return matchesSearch(c, f.q)
  })
}

/** Headline numbers for the cards above the table (one event or all). */
export function customerStats(list: Customer[], eventId: string | null) {
  const inScope = list.filter((c) => scoped(c, eventId).length)
  const active = inScope.filter((c) =>
    scoped(c, eventId).some((b) => isActive(b.status))
  )
  return {
    total: inScope.length,
    active: active.length,
    repeat: inScope.filter(isRepeat).length,
    noLogo: active.filter((c) => !c.logoPath).length,
  }
}

/** Table codes of the customer's active bookings (all bookings if none). */
export function customerCodes(c: Customer, eventId: string | null) {
  const bookings = scoped(c, eventId)
  const active = bookings.filter((b) => isActive(b.status))
  return uniq((active.length ? active : bookings).flatMap(bookingCodes)).sort(
    (a, b) => a.localeCompare(b, 'en', { numeric: true })
  )
}

/** The status shown in the list: the latest booking in scope. */
export const latestStatus = (c: Customer, eventId: string | null) =>
  scoped(c, eventId)[0]?.status
