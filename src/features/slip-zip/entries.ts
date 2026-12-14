/**
 * Which files go in an event's slip zip, and where: one folder per shop
 * (shop name, else customer name, plus the booking no. so two shops with the
 * same name never mix), holding the slips that counted as money in and any
 * refund slips. Rejected slips and voided entries are left out.
 */

export type ZipBooking = {
  id: string
  booking_no: string
  shop_name: string | null
  customer_name: string
}

export type ZipPayment = {
  id: string
  booking_id: string
  kind: 'slip' | 'cash' | 'refund' | 'void'
  amount: number | string
  created_at: string
  voids_id: string | null
  /** refund slip, in the slips bucket */
  image_path: string | null
  /** the counted slip's image, in the slips bucket */
  slip_path: string | null
}

export type ZipEntry = { path: string; storagePath: string }

/** Remove characters Windows and macOS refuse in a file or folder name. */
export function safeName(s: string) {
  const out = s
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
  return out.slice(0, 80) || 'ไม่มีชื่อ'
}

export function folderName(b: ZipBooking) {
  const name = b.shop_name?.trim() || b.customer_name.trim()
  return `${safeName(name)} (${safeName(b.booking_no)})`
}

const ext = (p: string) => {
  const m = /\.([a-z0-9]{1,5})$/i.exec(p)
  return m ? `.${m[1].toLowerCase()}` : ''
}

/** 'YYYY-MM-DD' in Thai time */
const bkkDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10)

export function zipEntries(
  bookings: ZipBooking[],
  payments: ZipPayment[]
): ZipEntry[] {
  const voided = new Set(
    payments.filter((p) => p.kind === 'void').map((p) => p.voids_id)
  )
  const byBooking = new Map(bookings.map((b) => [b.id, b]))
  const out: ZipEntry[] = []
  const counter = new Map<string, number>()

  const sorted = [...payments].sort((a, b) =>
    a.created_at.localeCompare(b.created_at)
  )
  for (const p of sorted) {
    if (voided.has(p.id)) continue
    const file =
      p.kind === 'slip'
        ? p.slip_path
        : p.kind === 'refund'
          ? p.image_path
          : null
    const b = byBooking.get(p.booking_id)
    if (!file || !b) continue
    const folder = folderName(b)
    const n = (counter.get(folder) ?? 0) + 1
    counter.set(folder, n)
    const label = p.kind === 'slip' ? 'สลิป' : 'คืนเงิน'
    const amount = Number(p.amount).toLocaleString('en-US')
    out.push({
      path: `${folder}/${String(n).padStart(2, '0')} ${label} ${amount} บาท ${bkkDate(p.created_at)}${ext(file)}`,
      storagePath: file,
    })
  }
  return out
}
