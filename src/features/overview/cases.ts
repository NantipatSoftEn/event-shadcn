import type { MoneyBooking, SlipRow } from './money'

/** How a confirmed booking stands with its money. */
export type ConfirmCase =
  | 'free'
  | 'paid_full'
  | 'partial'
  | 'slip_rejected'
  | 'no_slip'

export const CASES: {
  id: ConfirmCase
  label: string
  hint: string
  warn?: boolean
}[] = [
  {
    id: 'paid_full',
    label: 'จ่ายครบ',
    hint: 'เงินเข้าระบบครบยอดแล้ว',
  },
  {
    id: 'free',
    label: 'ฟรี',
    hint: 'แอดมินให้ฟรี ไม่ต้องจ่าย',
  },
  {
    id: 'partial',
    label: 'จ่ายบางส่วน',
    hint: 'มีเงินเข้าระบบแล้วแต่ยังไม่ครบยอด',
    warn: true,
  },
  {
    id: 'slip_rejected',
    label: 'สลิปถูกตีกลับ ยังไม่นับเงิน',
    hint: 'มีสลิปแต่ Slip2Go ตีกลับ แอดมินกดยืนยันการจองเอง ถ้าเงินเข้าจริงให้กด "นับสลิปนี้"',
    warn: true,
  },
  {
    id: 'no_slip',
    label: 'ไม่มีสลิปในระบบ',
    hint: 'ยืนยันแล้วแต่ไม่มีสลิปหรือเงินในระบบเลย ถ้าโอนทางแชท ให้อัปสลิปหรือบันทึกเงินสด',
    warn: true,
  },
]

export type CaseBooking = MoneyBooking & {
  event_id: string
  booking_no: string
  shop_name: string | null
  customer_name: string
  logo_path?: string | null
}

export type CaseRow = {
  booking: CaseBooking
  case: ConfirmCase
  /** baht still not in the system */
  left: number
  slips: number
  /** tables the booking holds now */
  tables: number
}

export function caseOf(b: MoneyBooking, slips: number): ConfirmCase {
  const paid = Number(b.paid_amount ?? 0)
  if (b.is_free || b.total_amount <= 0) return 'free'
  if (paid >= b.total_amount) return 'paid_full'
  if (paid > 0) return 'partial'
  return slips > 0 ? 'slip_rejected' : 'no_slip'
}

/** Every confirmed booking with its case. */
export function confirmCases(
  bookings: CaseBooking[],
  slips: Iterable<SlipRow>,
  tableCount: ReadonlyMap<string, number> = new Map()
): CaseRow[] {
  const count = new Map<string, number>()
  for (const s of slips)
    if (s.booking_id)
      count.set(s.booking_id, (count.get(s.booking_id) ?? 0) + 1)
  return bookings
    .filter((b) => b.status === 'confirmed')
    .map((b) => {
      const n = count.get(b.id) ?? 0
      return {
        booking: b,
        case: caseOf(b, n),
        left: Math.max(0, b.total_amount - Number(b.paid_amount ?? 0)),
        slips: n,
        tables: tableCount.get(b.id) ?? 0,
      }
    })
}
