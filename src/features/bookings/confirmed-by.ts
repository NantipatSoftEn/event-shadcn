import type { Booking } from '@/features/events/data/types'

export type ConfirmedBy = {
  /** true when nobody pressed anything (Slip2Go / nothing to pay) */
  auto: boolean
  /** full text, e.g. "ยืนยันอัตโนมัติ (Slip2Go)" or "ยืนยันโดย a@b.com" */
  label: string
  /** shorter text for the bookings table */
  short: string
}

/** Who or what confirmed the booking; null while it is not confirmed. */
export function confirmedBy(
  b: Pick<Booking, 'status' | 'confirmed_via' | 'confirmed_by_email'>
): ConfirmedBy | null {
  if (b.status !== 'confirmed') return null
  switch (b.confirmed_via) {
    case 'slip2go':
      return {
        auto: true,
        label: 'ยืนยันอัตโนมัติ (Slip2Go ตรวจสลิปผ่าน)',
        short: 'อัตโนมัติ · Slip2Go',
      }
    case 'free':
      return {
        auto: true,
        label: 'ยืนยันอัตโนมัติ (ไม่มียอดต้องชำระ)',
        short: 'อัตโนมัติ · ไม่มียอด',
      }
    case 'admin': {
      const who = b.confirmed_by_email ?? 'แอดมิน'
      return {
        auto: false,
        label: `ยืนยันโดย ${who}`,
        short: `โดย ${who.split('@')[0]}`,
      }
    }
    default:
      return {
        auto: false,
        label: 'ยืนยันโดย: ไม่ทราบ (ก่อนมีการบันทึก)',
        short: 'ไม่ทราบผู้ยืนยัน',
      }
  }
}
