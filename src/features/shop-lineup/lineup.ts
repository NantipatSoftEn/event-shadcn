// Cards of the "vendor lineup" picture: one card per confirmed booking,
// with the shop's logo and its table codes, ordered by table code.

export type LineupBooking = {
  id: string
  booking_no: string
  shop_name: string | null
  customer_name: string
  logo_path: string | null
  booking_tables: { table: { code: string } | null }[]
}

export type LineupCard = {
  id: string
  bookingNo: string
  name: string
  logoPath: string | null
  /** sorted, e.g. ['B01', 'S24'] */
  codes: string[]
}

const collator = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base',
})

/** A01 < A02 < A10 < B01 (numbers compared as numbers) */
export const byCode = (a: string, b: string) => collator.compare(a, b)

export function lineupCards(bookings: LineupBooking[]): LineupCard[] {
  return bookings
    .map((b) => ({
      id: b.id,
      bookingNo: b.booking_no,
      name: b.shop_name?.trim() || b.customer_name.trim(),
      logoPath: b.logo_path,
      codes: b.booking_tables
        .map((t) => t.table?.code?.trim())
        .filter((c): c is string => !!c)
        .sort(byCode),
    }))
    .filter((c) => c.codes.length > 0)
    .sort(
      (a, b) =>
        byCode(a.codes[0], b.codes[0]) || byCode(a.bookingNo, b.bookingNo)
    )
}

/** 'B01 • S24' */
export const codesLabel = (codes: string[]) => codes.join(' • ')
