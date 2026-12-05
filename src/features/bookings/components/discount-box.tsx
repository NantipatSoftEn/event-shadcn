import { useState } from 'react'
import { Gift, Loader2, Percent } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useSetBookingDiscount } from '@/features/events/data/api'
import { baht } from '@/features/events/data/constants'
import type { BookingWithDetails } from '@/features/events/data/types'
import { parseDiscount } from '../discount'

const ACTIVE = [
  'pending_payment',
  'awaiting_review',
  'partially_paid',
  'confirmed',
  'rejected',
]

/**
 * Admin discount for one booking: baht off, or "ฟรี" (the whole price). The full price is kept;
 * when nothing is left to pay the booking is confirmed and the confirmation email goes out.
 */
export function DiscountBox({ booking: b }: { booking: BookingWithDetails }) {
  const set = useSetBookingDiscount()
  const [typed, setTyped] = useState(
    b.discount_amount > 0 && !b.is_free ? String(b.discount_amount) : ''
  )
  const [freeOpen, setFreeOpen] = useState(false)
  const subtotal = b.subtotal_amount ?? b.total_amount
  const parsed = parseDiscount(typed, subtotal)
  const paid = Number(b.paid_amount ?? 0)
  if (!ACTIVE.includes(b.status)) return null

  const apply = (amount: number, free: boolean) =>
    set.mutate(
      { bookingId: b.id, amount, free },
      {
        onSuccess: () => {
          const due = subtotal - (free ? subtotal : amount)
          toast.success(
            free
              ? 'ตั้งเป็นจองฟรีแล้ว'
              : amount > 0
                ? `ใส่ส่วนลด ${baht(amount)} แล้ว`
                : 'ลบส่วนลดแล้ว'
          )
          if (paid >= due && b.status !== 'confirmed')
            toast.success('ไม่มียอดค้าง ยืนยันการจองและส่งอีเมลยืนยันแล้ว')
          setFreeOpen(false)
        },
        onError: (e) => toast.error(e.message),
      }
    )

  return (
    <div className='grid gap-2 rounded-md border p-3'>
      <div className='flex items-center justify-between gap-2'>
        <h3 className='flex items-center gap-1.5 font-semibold'>
          <Percent className='size-4' /> ส่วนลด / ฟรี
        </h3>
        {b.is_free && (
          <span className='rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400'>
            จองฟรี
          </span>
        )}
      </div>
      <div className='flex items-end gap-2'>
        <div className='grid flex-1 gap-1'>
          <Label htmlFor={`disc-${b.id}`} className='text-xs'>
            ส่วนลด (บาท) จากราคาเต็ม {baht(subtotal)}
          </Label>
          <Input
            id={`disc-${b.id}`}
            inputMode='numeric'
            placeholder='0'
            value={typed}
            aria-invalid={!!parsed.error}
            onChange={(e) => setTyped(e.target.value)}
            className='h-8'
          />
        </div>
        <Button
          size='sm'
          variant='outline'
          disabled={
            !!parsed.error ||
            set.isPending ||
            (!b.is_free && parsed.amount === b.discount_amount)
          }
          onClick={() => apply(parsed.amount, false)}
        >
          {set.isPending && <Loader2 className='animate-spin' />}
          บันทึกส่วนลด
        </Button>
        <Button
          size='sm'
          disabled={b.is_free || set.isPending}
          onClick={() => setFreeOpen(true)}
        >
          <Gift /> ฟรี
        </Button>
      </div>
      {parsed.error && (
        <p className='text-xs text-destructive'>{parsed.error}</p>
      )}
      {!parsed.error && parsed.amount > 0 && (
        <p className='text-xs text-muted-foreground'>
          ยอดที่ต้องชำระจะเป็น {baht(subtotal - parsed.amount)}
        </p>
      )}
      <ConfirmDialog
        open={freeOpen}
        onOpenChange={setFreeOpen}
        title={`ให้ ${b.booking_no} จองฟรี?`}
        desc={`ส่วนลดเท่าราคาเต็ม ${baht(subtotal)} ยอดที่ต้องชำระเป็น 0 การจองจะถูกยืนยันและส่งอีเมลยืนยันให้ลูกค้า${
          paid > 0 ? ` (ชำระมาแล้ว ${baht(paid)} ต้องคืนเงินเอง)` : ''
        }`}
        confirmText='ยืนยันจองฟรี'
        cancelBtnText='ไม่ใช่'
        isLoading={set.isPending}
        handleConfirm={() => apply(subtotal, true)}
      />
    </div>
  )
}
