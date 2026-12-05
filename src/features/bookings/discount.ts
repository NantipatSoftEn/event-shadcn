// Admin discount / free rules, pure so they can be unit tested. The database applies the same
// rules in public.set_booking_discount and public.change_booking_tables
// (supabase/migrations/20261206040000_no_slip_booking.sql): keep the two in step.

/** Read the typed discount: whole baht, 0 to the full price. Returns an error in Thai when not. */
export function parseDiscount(
  typed: string,
  subtotal: number
): { amount: number; error: string | null } {
  const t = typed.replace(/,/g, '').trim()
  if (!t) return { amount: 0, error: null }
  const n = Number(t)
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n))
    return { amount: 0, error: 'กรอกส่วนลดเป็นจำนวนเต็มบาท' }
  if (n > subtotal)
    return {
      amount: n,
      error: `ส่วนลดเกินราคาเต็ม (${subtotal.toLocaleString('th-TH')} บาท)`,
    }
  return { amount: n, error: null }
}

/** The discount after the tables change: free stays free, a baht discount stays (capped). */
export function discountAfterChange(
  newSubtotal: number,
  discount: number,
  isFree: boolean
) {
  return isFree ? newSubtotal : Math.min(discount, newSubtotal)
}
