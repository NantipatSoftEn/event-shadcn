import { useState } from 'react'
import { CheckCircle2, Loader2, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { saveCheckin, undoCheckin, useRefreshCheckins } from './api'
import { type DayKey, dayLabel, dayShort, TRIAL, timeOf } from './days'
import type { CheckinRow } from './rows'
import { ShopLogo } from './shop-logo'

/**
 * Check a shop in for the day, or change / undo that day's check-in (Army 2026-12-21):
 * name + phone come from the booking (editable), tick "รับป้ายร้าน", press เช็คอิน.
 */
export function CheckinDialog({
  row,
  day,
  eventId,
  logoUrl,
  method,
  onClose,
}: {
  row: CheckinRow | null
  day: DayKey
  eventId: string
  logoUrl?: string
  method: 'scan' | 'manual'
  onClose: () => void
}) {
  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[92dvh] overflow-y-auto sm:max-w-md'>
        {row && (
          <CheckinForm
            // a new form for each shop and day
            key={`${row.booking.id}-${day}`}
            row={row}
            day={day}
            eventId={eventId}
            logoUrl={logoUrl}
            method={method}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function CheckinForm({
  row,
  day,
  eventId,
  logoUrl,
  method,
  onClose,
}: {
  row: CheckinRow
  day: DayKey
  eventId: string
  logoUrl?: string
  method: 'scan' | 'manual'
  onClose: () => void
}) {
  const c = row.checkin
  const b = row.booking
  const [name, setName] = useState(c?.registrant_name ?? b.customer_name)
  const [phone, setPhone] = useState(c?.registrant_phone ?? b.phone)
  const signElsewhere = !!row.signDay && row.signDay !== day
  const [sign, setSign] = useState(c?.sign_received ?? false)
  const [busy, setBusy] = useState(false)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const refresh = useRefreshCheckins()

  const save = async () => {
    setBusy(true)
    try {
      await saveCheckin({
        bookingId: b.id,
        day,
        name,
        phone,
        sign: sign && !signElsewhere,
        method,
      })
      toast.success(c ? `บันทึก ${row.name} แล้ว` : `เช็คอิน ${row.name} แล้ว`)
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ')
    } finally {
      setBusy(false)
      refresh(eventId)
    }
  }

  const undo = async () => {
    setBusy(true)
    try {
      await undoCheckin(b.id, day)
      toast.success(`ยกเลิกเช็คอิน ${row.name} แล้ว`)
      setConfirmUndo(false)
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ยกเลิกไม่สำเร็จ')
    } finally {
      setBusy(false)
      refresh(eventId)
    }
  }

  return (
    <>
      <DialogHeader className='text-start'>
        <DialogTitle className='flex items-center gap-2'>
          เช็คอินร้านค้า
          <Badge variant={day === TRIAL ? 'outline' : 'secondary'}>
            {dayLabel(day)}
          </Badge>
        </DialogTitle>
        <DialogDescription>
          ตรวจเลขโต๊ะและโลโก้ให้ตรงก่อนให้ป้ายร้าน
        </DialogDescription>
      </DialogHeader>

      <div className='flex items-center gap-3 rounded-lg border p-3'>
        <ShopLogo url={logoUrl} name={row.name} className='size-16' />
        <div className='min-w-0'>
          <div className='truncate text-lg font-bold'>{row.name}</div>
          <div className='font-extrabold text-red-700 dark:text-red-400'>
            {row.codesText || '-'}
            <span className='ms-2 text-xs font-normal text-muted-foreground'>
              {row.codes.length} โต๊ะ
            </span>
          </div>
          <div className='text-xs text-muted-foreground'>
            {b.booking_no} · ผู้จอง {b.customer_name}
          </div>
        </div>
      </div>

      {c ? (
        <div className='flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'>
          <CheckCircle2 className='mt-0.5 size-4 shrink-0' />
          <div>
            เช็คอินแล้ว {timeOf(c.checked_in_at)} น. (
            {c.method === 'scan' ? 'สแกน QR' : 'เช็คอินมือ'})
            {c.checked_in_by && (
              <div className='text-xs opacity-80'>โดย {c.checked_in_by}</div>
            )}
          </div>
        </div>
      ) : (
        <div className='rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200'>
          ยังไม่ได้เช็คอิน
          {day === TRIAL ? 'ในวันทดลอง' : `วันที่ ${dayShort(day)}`}
        </div>
      )}

      <div className='grid gap-3'>
        <div className='grid gap-1.5'>
          <Label htmlFor='ci-name'>ชื่อผู้ลงทะเบียน</Label>
          <Input
            id='ci-name'
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={200}
          />
        </div>
        <div className='grid gap-1.5'>
          <Label htmlFor='ci-phone'>เบอร์โทร</Label>
          <Input
            id='ci-phone'
            inputMode='tel'
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={50}
          />
        </div>
        <label className='flex items-center gap-3 rounded-lg border p-3 text-base font-semibold has-[:disabled]:opacity-70'>
          <Checkbox
            checked={signElsewhere || sign}
            disabled={signElsewhere}
            onCheckedChange={(v) => setSign(v === true)}
            className='size-6'
          />
          รับป้ายร้าน
          {signElsewhere && (
            <span className='text-sm font-normal text-muted-foreground'>
              รับแล้ว ({dayShort(row.signDay!)})
            </span>
          )}
        </label>
      </div>

      <DialogFooter className='gap-2 sm:justify-between'>
        {c ? (
          <Button
            variant='outline'
            className='text-destructive'
            disabled={busy}
            onClick={() => setConfirmUndo(true)}
          >
            <RotateCcw /> ยกเลิกเช็คอิน
          </Button>
        ) : (
          <span />
        )}
        <Button size='lg' disabled={busy} onClick={save}>
          {busy ? <Loader2 className='animate-spin' /> : <CheckCircle2 />}
          {c ? 'บันทึก' : 'เช็คอิน'}
        </Button>
      </DialogFooter>

      <ConfirmDialog
        open={confirmUndo}
        onOpenChange={setConfirmUndo}
        title='ยกเลิกเช็คอิน?'
        desc={`ลบการเช็คอินของ ${row.name} ${dayLabel(day)} ออก${c?.sign_received ? ' รวมถึงการรับป้ายร้าน' : ''}`}
        cancelBtnText='ไม่ยกเลิก'
        confirmText='ยกเลิกเช็คอิน'
        destructive
        isLoading={busy}
        handleConfirm={undo}
      />
    </>
  )
}
