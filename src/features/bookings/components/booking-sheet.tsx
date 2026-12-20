import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import {
  ArrowLeftRight,
  Check,
  ExternalLink,
  ImageOff,
  ImagePlus,
  Loader2,
  Mail,
  Pencil,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  LOCALE_NAME_TH,
  LOCALE_SHORT,
  LOCALES,
  type Locale,
  toLocale,
} from '@/lib/i18n/locales'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { checkSlip } from '@/features/booking/api'
import { checkLogo, LOGO_MIN } from '@/features/booking/logo-check'
import { CheckinQrBox } from '@/features/checkin/qr-box'
import { useResendConfirmation } from '@/features/email-test/api'
import { StatusBadge } from '@/features/events/components/status-badge'
import {
  slipUrl,
  useApproveSlip,
  useCancelBooking,
  useCountSlip,
  useDiscardSlip,
  useRejectSlip,
  useUpdateBookingEmail,
  useUpdateBookingLocale,
  useUpdateBookingLogo,
} from '@/features/events/data/api'
import {
  baht,
  bookingStatusLabel,
  slipStatusLabel,
} from '@/features/events/data/constants'
import type {
  BookingWithDetails,
  PaymentSlip,
} from '@/features/events/data/types'
import { SurveyEmailBox } from '@/features/survey-email/booking-box'
import { TableChangeHistory } from '@/features/table-changes/history'
import { canChangeTables } from '../can-change'
import { confirmedBy } from '../confirmed-by'
import { parseEmailInput } from '../email'
import { approvedBySlip2Go, SLIP2GO_LABEL } from '../slip2go'
import { BookingJourney } from './booking-journey'
import { DiscountBox } from './discount-box'
import { PaymentLedger } from './payment-ledger'

const dt = (s: string | null) =>
  s ? format(new Date(s), 'd MMM yyyy HH:mm') : '-'

export function BookingSheet({
  booking: b,
  onOpenChange,
  onChangeTables,
}: {
  booking: BookingWithDetails | null
  onOpenChange: (o: boolean) => void
  onChangeTables: (bookingId: string) => void
}) {
  const [cancelOpen, setCancelOpen] = useState(false)
  const cancel = useCancelBooking()
  const confirmer = b ? confirmedBy(b) : null
  const canCancel =
    b &&
    [
      'pending_payment',
      'awaiting_review',
      'partially_paid',
      'rejected',
      'confirmed',
    ].includes(b.status)

  return (
    <Sheet open={!!b} onOpenChange={onOpenChange}>
      <SheetContent className='w-full gap-0 overflow-y-auto sm:max-w-lg'>
        {b && (
          <>
            <SheetHeader>
              <SheetTitle className='flex items-center gap-2'>
                {b.booking_no}
                <StatusBadge
                  status={b.status}
                  label={bookingStatusLabel[b.status]}
                />
                <LocaleBadge locale={toLocale(b.locale)} />
              </SheetTitle>
              <SheetDescription>
                {b.event?.name} · จองเมื่อ {dt(b.created_at)}
                {confirmer && (
                  <span
                    className={
                      confirmer.auto
                        ? 'mt-1 flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400'
                        : 'mt-1 flex items-center gap-1 font-medium text-sky-700 dark:text-sky-400'
                    }
                  >
                    {confirmer.auto ? (
                      <ShieldCheck className='size-4 shrink-0' />
                    ) : (
                      <UserCheck className='size-4 shrink-0' />
                    )}
                    <span className='break-all'>
                      {confirmer.label} · {dt(b.confirmed_at)}
                    </span>
                  </span>
                )}
              </SheetDescription>
            </SheetHeader>
            <div className='grid gap-5 px-4 pb-6'>
              <BookingJourney booking={b} />

              <dl className='grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm'>
                {b.shop_name && (
                  <>
                    <dt className='text-muted-foreground'>ร้าน / แบรนด์</dt>
                    <dd className='font-medium'>{b.shop_name}</dd>
                  </>
                )}
                <dt className='text-muted-foreground'>ชื่อ</dt>
                <dd>{b.customer_name}</dd>
                <dt className='text-muted-foreground'>เบอร์</dt>
                <dd>
                  <a href={`tel:${b.phone}`} className='underline'>
                    {b.phone}
                  </a>
                </dd>
                {b.product_category && (
                  <>
                    <dt className='text-muted-foreground'>ประเภทสินค้า</dt>
                    <dd>{b.product_category}</dd>
                  </>
                )}
                <dt className='text-muted-foreground'>ไฟฟ้าในบูท</dt>
                <dd>{b.needs_power ? 'ต้องการ' : 'ไม่ต้องการ'}</dd>
                {b.line_id && (
                  <>
                    <dt className='text-muted-foreground'>LINE</dt>
                    <dd>{b.line_id}</dd>
                  </>
                )}
                <dt className='text-muted-foreground'>อีเมล</dt>
                <dd>
                  <EmailField key={b.id} booking={b} />
                </dd>
                <dt className='text-muted-foreground'>ภาษาลูกค้า</dt>
                <dd>
                  <LocaleField booking={b} />
                </dd>
                {b.customer_note && (
                  <>
                    <dt className='text-muted-foreground'>ข้อความลูกค้า</dt>
                    <dd>{b.customer_note}</dd>
                  </>
                )}
                {b.admin_note && (
                  <>
                    <dt className='text-muted-foreground'>โน้ตแอดมิน</dt>
                    <dd>{b.admin_note}</dd>
                  </>
                )}
              </dl>

              <div className='rounded-md border'>
                {b.booking_tables.map((x) => (
                  <div
                    key={x.table?.id}
                    className='flex justify-between border-b px-3 py-2 text-sm last:border-0'
                  >
                    <span className='font-semibold'>{x.table?.code}</span>
                    <span className='tabular-nums'>{baht(x.price)}</span>
                  </div>
                ))}
                {b.power_fee > 0 && (
                  <div className='flex justify-between border-b px-3 py-2 text-sm'>
                    <span>ค่าไฟฟ้า</span>
                    <span className='tabular-nums'>{baht(b.power_fee)}</span>
                  </div>
                )}
                {b.discount_amount > 0 && (
                  <>
                    <div className='flex justify-between border-b px-3 py-2 text-sm'>
                      <span>ราคาเต็ม</span>
                      <span className='tabular-nums'>
                        {baht(b.subtotal_amount)}
                      </span>
                    </div>
                    <div className='flex justify-between border-b px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400'>
                      <span>{b.is_free ? 'ส่วนลด (ฟรี)' : 'ส่วนลด'}</span>
                      <span className='tabular-nums'>
                        -{baht(b.discount_amount)}
                      </span>
                    </div>
                  </>
                )}
                <div className='flex justify-between bg-muted/50 px-3 py-2 text-sm font-semibold'>
                  <span>ยอดที่ต้องชำระ</span>
                  <span className='tabular-nums'>{baht(b.total_amount)}</span>
                </div>
              </div>

              <TableChangeHistory bookingId={b.id} />

              <DiscountBox key={`${b.id}-${b.discount_amount}`} booking={b} />

              <PaymentLedger booking={b} />

              <EmailStatusBox booking={b} />
              <SurveyEmailBox booking={b} />
              <CheckinQrBox booking={b} />

              <LogoBox
                key={b.id}
                bookingId={b.id}
                eventId={b.event_id}
                path={b.logo_path}
              />

              <div className='grid gap-3'>
                <h3 className='font-semibold'>
                  สลิป ({b.payment_slips.length})
                </h3>
                {b.payment_slips.length === 0 && (
                  <p className='text-sm text-muted-foreground'>
                    ลูกค้ายังไม่ได้ส่งสลิป
                  </p>
                )}
                {b.payment_slips.map((s, i) => (
                  <SlipCard
                    key={s.id}
                    slip={s}
                    expected={
                      b.event?.installment_min_percent != null
                        ? null
                        : Math.max(0, b.total_amount - Number(b.paid_amount))
                    }
                    latest={i === 0}
                    bookingOpen={[
                      'awaiting_review',
                      'rejected',
                      'pending_payment',
                      'partially_paid',
                    ].includes(b.status)}
                  />
                ))}
              </div>

              {canChangeTables(b.status) && (
                <Button variant='outline' onClick={() => onChangeTables(b.id)}>
                  <ArrowLeftRight /> เปลี่ยนโต๊ะ
                </Button>
              )}
              {canCancel && (
                <Button
                  variant='outline'
                  className='text-destructive'
                  onClick={() => setCancelOpen(true)}
                >
                  ยกเลิกการจองและปลดโต๊ะ
                </Button>
              )}
            </div>
            <ConfirmDialog
              open={cancelOpen}
              onOpenChange={setCancelOpen}
              title={`ยกเลิก ${b.booking_no}?`}
              desc='โต๊ะทั้งหมดในการจองนี้จะกลับมาว่างให้คนอื่นจองได้ทันที'
              confirmText='ยกเลิกการจอง'
              cancelBtnText='ไม่ใช่'
              destructive
              isLoading={cancel.isPending}
              handleConfirm={() =>
                cancel.mutate(
                  { bookingId: b.id },
                  {
                    onSuccess: () => {
                      toast.success('ยกเลิกการจองแล้ว')
                      setCancelOpen(false)
                    },
                  }
                )
              }
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function SlipCard({
  slip,
  expected,
  latest,
  bookingOpen,
}: {
  slip: PaymentSlip
  /** what the slip should be (no installments); null = any amount counts */
  expected: number | null
  latest: boolean
  bookingOpen: boolean
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [release, setRelease] = useState(false)
  const approve = useApproveSlip()
  const reject = useRejectSlip()
  const [rechecking, setRechecking] = useState(false)
  const recheck = async () => {
    setRechecking(true)
    const r = await checkSlip({ slipId: slip.id })
    setRechecking(false)
    // realtime on payment_slips refreshes the sheet with the new result
    if (r.confirmed) toast.success('สลิปผ่าน ยืนยันการจองแล้ว')
    else if (r.result === 'passed') toast.success(r.message)
    else toast.error(r.message)
  }

  useEffect(() => {
    let alive = true
    slipUrl(slip.image_path)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [slip.image_path])

  const byAdmin = slip.added_by != null
  const mismatch =
    expected != null &&
    slip.status === 'pending' &&
    slip.amount != null &&
    slip.amount !== expected
  const reviewable =
    !byAdmin && latest && slip.status === 'pending' && bookingOpen
  const adminPending =
    byAdmin &&
    slip.status === 'pending' &&
    slip.verify_status !== 'checking' &&
    slip.verify_status !== null

  return (
    <div className='grid gap-3 rounded-md border p-3'>
      <div className='flex items-center justify-between text-sm'>
        <span>
          {byAdmin ? 'แอดมินเพิ่ม' : 'ส่งเมื่อ'} {dt(slip.created_at)}
        </span>
        <StatusBadge
          status={slip.status}
          label={
            approvedBySlip2Go(slip)
              ? SLIP2GO_LABEL
              : slipStatusLabel[slip.status]
          }
        />
      </div>
      {url && !failed ? (
        <a
          href={url}
          target='_blank'
          rel='noreferrer'
          className='group relative'
        >
          <img
            src={url}
            alt='สลิปโอนเงิน'
            className='max-h-[420px] w-full rounded bg-muted object-contain'
            onError={() => setFailed(true)}
          />
          <ExternalLink className='absolute end-2 top-2 size-4 opacity-0 group-hover:opacity-100' />
        </a>
      ) : (
        <div className='flex h-32 items-center justify-center gap-2 rounded bg-muted text-sm text-muted-foreground'>
          <ImageOff className='size-4' />
          {failed ? 'เปิดรูปสลิปไม่ได้' : 'กำลังโหลดรูป…'}
        </div>
      )}
      <VerifyBox
        slip={slip}
        canRecheck={
          slip.status === 'pending' &&
          (slip.verify_status === null || slip.verify_status === 'error') &&
          bookingOpen
        }
        rechecking={rechecking}
        onRecheck={recheck}
      />
      <dl className='grid grid-cols-2 gap-1 text-sm'>
        <dt className='text-muted-foreground'>ยอดในสลิป</dt>
        <dd className={mismatch ? 'font-semibold text-destructive' : ''}>
          {baht(slip.amount)}
          {mismatch && ` (ต้องชำระ ${baht(expected)})`}
        </dd>
        <dt className='text-muted-foreground'>เวลาโอน</dt>
        <dd>{dt(slip.transferred_at)}</dd>
        {slip.reject_reason && (
          <>
            <dt className='text-muted-foreground'>เหตุผลที่ไม่ผ่าน</dt>
            <dd>{slip.reject_reason}</dd>
          </>
        )}
      </dl>
      {adminPending && <AdminSlipDecision slip={slip} />}
      {reviewable && !rejecting && (
        <div className='grid grid-cols-2 gap-2'>
          <Button
            variant='outline'
            onClick={() => setRejecting(true)}
            disabled={approve.isPending}
          >
            <X /> ไม่ผ่าน
          </Button>
          <Button
            onClick={() =>
              approve.mutate(
                { slipId: slip.id },
                {
                  onSuccess: () =>
                    toast.success('อนุมัติสลิปแล้ว นับยอดเรียบร้อย'),
                }
              )
            }
            disabled={approve.isPending}
          >
            <Check /> อนุมัติ
          </Button>
        </div>
      )}
      {reviewable && rejecting && (
        <div className='grid gap-2'>
          <Label htmlFor={`r-${slip.id}`}>เหตุผล (ลูกค้าจะเห็น)</Label>
          <Textarea
            id={`r-${slip.id}`}
            rows={2}
            value={reason}
            placeholder='เช่น ยอดไม่ตรง / สลิปไม่ชัด'
            onChange={(e) => setReason(e.target.value)}
          />
          <label className='flex items-center gap-2 text-sm'>
            <Checkbox
              checked={release}
              onCheckedChange={(v) => setRelease(v === true)}
            />
            ยกเลิกการจองและปลดโต๊ะเลย (ถ้าไม่เลือก ลูกค้าส่งสลิปใหม่ได้)
          </label>
          <div className='grid grid-cols-2 gap-2'>
            <Button variant='ghost' onClick={() => setRejecting(false)}>
              กลับ
            </Button>
            <Button
              variant='destructive'
              disabled={!reason.trim() || reject.isPending}
              onClick={() =>
                reject.mutate(
                  { slipId: slip.id, reason: reason.trim(), release },
                  {
                    onSuccess: () => {
                      toast.success('บันทึกว่าไม่ผ่านแล้ว')
                      setRejecting(false)
                    },
                  }
                )
              }
            >
              ยืนยันไม่ผ่าน
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/** An admin's own slip that Slip2Go did not pass: the admin counts it anyway or drops it. */
function AdminSlipDecision({ slip }: { slip: PaymentSlip }) {
  const [amount, setAmount] = useState(
    String(slip.verified_amount ?? slip.amount ?? '')
  )
  const count = useCountSlip()
  const discard = useDiscardSlip()
  const n = Number(amount)
  return (
    <div className='grid gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-2'>
      <p className='text-sm font-medium text-destructive'>
        สลิปนี้ยังไม่ถูกนับยอด เลือกว่าจะนับหรือยกเลิก
      </p>
      <div className='flex items-end gap-2'>
        <div className='grid flex-1 gap-1'>
          <Label htmlFor={`cnt-${slip.id}`} className='text-xs'>
            ยอดที่จะนับ (บาท)
          </Label>
          <Input
            id={`cnt-${slip.id}`}
            type='number'
            inputMode='decimal'
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <Button
          size='sm'
          disabled={!(n > 0) || count.isPending}
          onClick={() =>
            count.mutate(
              { slipId: slip.id, amount: n },
              {
                onSuccess: () => toast.success('นับยอดแล้ว'),
                onError: (e) => toast.error(e.message),
              }
            )
          }
        >
          <Check /> ยืนยันนับยอด
        </Button>
        <Button
          size='sm'
          variant='outline'
          disabled={discard.isPending}
          onClick={() =>
            discard.mutate(
              { slipId: slip.id },
              {
                onSuccess: () => toast.success('ยกเลิกสลิปแล้ว'),
                onError: (e) => toast.error(e.message),
              }
            )
          }
        >
          <X /> ยกเลิกสลิป
        </Button>
      </div>
    </div>
  )
}

/** The shop logo, which the back office can add, change or remove (customers sometimes forget it). */
function LogoBox({
  bookingId,
  eventId,
  path,
}: {
  bookingId: string
  eventId: string
  path: string | null
}) {
  const [signed, setSigned] = useState<{ path: string; url: string } | null>(
    null
  )
  const url = signed && signed.path === path ? signed.url : null
  const [removeOpen, setRemoveOpen] = useState(false)
  const update = useUpdateBookingLogo()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    if (path)
      slipUrl(path, 'logos')
        .then((u) => alive && setSigned({ path, url: u }))
        .catch(() => {})
    return () => {
      alive = false
    }
  }, [path])

  const pick = async (f: File | undefined) => {
    if (!f) return
    if (!LOGO_TYPES.includes(f.type))
      return toast.error('ใช้ไฟล์ JPG, PNG หรือ WEBP')
    if (f.size > LOGO_MAX_BYTES) return toast.error('ไฟล์ใหญ่เกิน 8 MB')
    const problem = await checkLogo(f)
    if (problem) return toast.error(problem)
    update.mutate(
      { bookingId, eventId, file: f },
      {
        onSuccess: () =>
          toast.success(path ? 'เปลี่ยนโลโก้แล้ว' : 'อัปโหลดโลโก้แล้ว'),
        onError: (e) => toast.error(e.message),
      }
    )
  }

  return (
    <div className='grid gap-2'>
      <h3 className='font-semibold'>โลโก้ร้าน</h3>
      {path ? (
        url ? (
          <a
            href={url}
            target='_blank'
            rel='noreferrer'
            className='flex items-center gap-3 rounded-md border p-2 text-sm hover:bg-muted/50'
          >
            <img
              src={url}
              alt='โลโก้ร้าน'
              className='size-32 rounded bg-white object-contain'
            />
            เปิดไฟล์ขนาดเต็มเพื่อดาวน์โหลด
            <ExternalLink className='ms-auto size-4' />
          </a>
        ) : (
          <p className='text-sm text-muted-foreground'>กำลังโหลด…</p>
        )
      ) : (
        <p className='flex items-center gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground'>
          <ImageOff className='size-4' /> ลูกค้ายังไม่ได้อัปโหลดโลโก้
        </p>
      )}
      <input
        ref={inputRef}
        type='file'
        accept={LOGO_TYPES.join(',')}
        className='hidden'
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <div className='flex flex-wrap gap-2'>
        <Button
          size='sm'
          variant='outline'
          disabled={update.isPending}
          onClick={() => inputRef.current?.click()}
        >
          {update.isPending ? (
            <Loader2 className='animate-spin' />
          ) : (
            <ImagePlus />
          )}
          {path ? 'เปลี่ยนโลโก้' : 'อัปโหลดโลโก้'}
        </Button>
        {path && (
          <Button
            size='sm'
            variant='ghost'
            className='text-destructive'
            disabled={update.isPending}
            onClick={() => setRemoveOpen(true)}
          >
            <Trash2 /> ลบโลโก้
          </Button>
        )}
      </div>
      <p className='text-xs text-muted-foreground'>
        JPG, PNG หรือ WEBP อย่างน้อย {LOGO_MIN}×{LOGO_MIN} px ·
        โลโก้จะแสดงบนโต๊ะในผังเมื่อการจองยืนยันแล้ว
      </p>
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title='ลบโลโก้ร้าน?'
        desc='โลโก้จะหายจากโต๊ะในผัง อัปโหลดใหม่ได้ภายหลัง'
        confirmText='ลบโลโก้'
        destructive
        handleConfirm={() =>
          update.mutate(
            { bookingId, eventId, file: null },
            {
              onSuccess: () => {
                setRemoveOpen(false)
                toast.success('ลบโลโก้แล้ว')
              },
              onError: (e) => toast.error(e.message),
            }
          )
        }
      />
    </div>
  )
}

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const LOGO_MAX_BYTES = 8 * 1024 * 1024

const verifyLook = {
  passed: {
    icon: ShieldCheck,
    tone: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    title: 'Slip2Go: สลิปถูกต้อง',
  },
  failed: {
    icon: ShieldAlert,
    tone: 'border-destructive/40 bg-destructive/10 text-destructive',
    title: 'Slip2Go: สลิปไม่ผ่าน',
  },
  error: {
    icon: ShieldQuestion,
    tone: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400',
    title: 'Slip2Go: ตรวจอัตโนมัติไม่ได้',
  },
  checking: {
    icon: Loader2,
    tone: 'bg-muted text-muted-foreground',
    title: 'Slip2Go: กำลังตรวจ…',
  },
} as const

/** The automatic Slip2Go result for one slip, and a button to check again. */
function VerifyBox({
  slip,
  canRecheck,
  rechecking,
  onRecheck,
}: {
  slip: PaymentSlip
  canRecheck: boolean
  rechecking: boolean
  onRecheck: () => void
}) {
  const look = slip.verify_status ? verifyLook[slip.verify_status] : null
  const Icon = look?.icon
  return (
    <div
      className={`grid gap-1 rounded-md border p-2 text-sm ${look?.tone ?? 'bg-muted/50'}`}
    >
      <div className='flex items-center justify-between gap-2'>
        <span className='flex items-center gap-1.5 font-medium'>
          {Icon && (
            <Icon
              className={`size-4 ${slip.verify_status === 'checking' ? 'animate-spin' : ''}`}
            />
          )}
          {look?.title ?? 'ยังไม่ได้ตรวจอัตโนมัติ'}
        </span>
        {canRecheck && (
          <Button
            size='sm'
            variant='outline'
            className='h-7'
            disabled={rechecking}
            onClick={onRecheck}
          >
            {rechecking ? <Loader2 className='animate-spin' /> : <RefreshCw />}
            ตรวจอีกครั้ง
          </Button>
        )}
      </div>
      {slip.verify_message && <p>{slip.verify_message}</p>}
      {slip.trans_ref && (
        <dl className='grid grid-cols-[auto_1fr] gap-x-3 text-xs opacity-90'>
          <dt>ยอดจริง</dt>
          <dd>{baht(slip.verified_amount)}</dd>
          <dt>ผู้รับ</dt>
          <dd>
            {slip.receiver_name ?? '-'} {slip.receiver_account ?? ''}
          </dd>
          <dt>ผู้โอน</dt>
          <dd>{slip.sender_name ?? '-'}</dd>
          <dt>เลขอ้างอิง</dt>
          <dd className='font-mono break-all'>{slip.trans_ref}</dd>
        </dl>
      )}
    </div>
  )
}

/** Confirmation email state, and a button to send it again once confirmed. */
function EmailStatusBox({ booking: b }: { booking: BookingWithDetails }) {
  const resend = useResendConfirmation()
  const st = b.confirmation_email_status
  return (
    <div
      className={`grid gap-2 rounded-md border p-3 text-sm ${
        st === 'failed' ? 'border-destructive/40 bg-destructive/10' : ''
      }`}
    >
      <div className='flex items-center justify-between gap-2'>
        <span className='flex items-center gap-1.5'>
          <Mail className='size-4' />
          <span className='text-muted-foreground'>อีเมลยืนยัน:</span>
          {st === 'sent' ? (
            <span className='font-medium text-emerald-700 dark:text-emerald-400'>
              ส่งแล้ว {dt(b.confirmation_email_sent_at)}
            </span>
          ) : st === 'failed' ? (
            <span className='font-medium text-destructive'>ส่งไม่สำเร็จ</span>
          ) : (
            <span>ยังไม่ส่ง</span>
          )}
        </span>
        {b.status === 'confirmed' && (
          <Button
            size='sm'
            variant='outline'
            className='h-7'
            disabled={resend.isPending}
            onClick={() =>
              resend.mutate(b.id, {
                onSuccess: (r) =>
                  r.ok
                    ? toast.success(`ส่งอีเมลไปที่ ${r.to} แล้ว`)
                    : toast.error(r.error ?? 'ส่งอีเมลไม่สำเร็จ'),
                onError: (e) => toast.error(e.message),
              })
            }
          >
            {resend.isPending ? (
              <Loader2 className='animate-spin' />
            ) : (
              <RefreshCw />
            )}
            ส่งอีเมลอีกครั้ง
          </Button>
        )}
      </div>
      {st === 'failed' && b.confirmation_email_error && (
        <p className='text-destructive'>{b.confirmation_email_error}</p>
      )}
    </div>
  )
}

/** TH / EN / 繁中: the language the customer booked in (their emails use it). */
function LocaleBadge({ locale }: { locale: Locale }) {
  return (
    <span
      title={`ลูกค้าใช้ภาษา${LOCALE_NAME_TH[locale]}`}
      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-semibold ${
        locale === 'th'
          ? 'text-muted-foreground'
          : 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400'
      }`}
    >
      {LOCALE_SHORT[locale]}
    </span>
  )
}

/** The customer's language, changeable: emails (and "ส่งอีเมลอีกครั้ง") go out in it. */
function LocaleField({ booking: b }: { booking: BookingWithDetails }) {
  const update = useUpdateBookingLocale()
  const current = toLocale(b.locale)
  return (
    <div className='grid gap-1'>
      <Select
        value={current}
        disabled={update.isPending}
        onValueChange={(v) => {
          const locale = toLocale(v)
          if (locale === current) return
          update.mutate(
            { bookingId: b.id, locale },
            {
              onSuccess: () =>
                toast.success(
                  `เปลี่ยนภาษาอีเมลเป็น${LOCALE_NAME_TH[locale]}แล้ว`
                ),
              onError: (e) => toast.error(`เปลี่ยนภาษาไม่สำเร็จ: ${e.message}`),
            }
          )
        }}
      >
        <SelectTrigger
          size='sm'
          className='h-7 w-44'
          aria-label='ภาษาของลูกค้า'
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LOCALES.map((l) => (
            <SelectItem key={l} value={l}>
              {LOCALE_SHORT[l]} · {LOCALE_NAME_TH[l]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className='text-xs text-muted-foreground'>
        อีเมลถึงลูกค้าจะส่งเป็นภาษานี้
      </p>
    </div>
  )
}

/** Customer email with an inline editor for admins. */
function EmailField({ booking: b }: { booking: BookingWithDetails }) {
  const update = useUpdateBookingEmail()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [showResendHint, setShowResendHint] = useState(false)

  const start = () => {
    setValue(b.email ?? '')
    setError(null)
    setShowResendHint(false)
    setEditing(true)
  }

  const save = () => {
    const parsed = parseEmailInput(value)
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    if (parsed.email === (b.email ?? null)) {
      setEditing(false)
      return
    }
    update.mutate(
      { bookingId: b.id, email: parsed.email },
      {
        onSuccess: () => {
          toast.success(parsed.email ? 'บันทึกอีเมลแล้ว' : 'ลบอีเมลแล้ว')
          setEditing(false)
          setShowResendHint(b.status === 'confirmed' && !!parsed.email)
        },
        onError: (e) => toast.error(`บันทึกอีเมลไม่สำเร็จ: ${e.message}`),
      }
    )
  }

  if (!editing)
    return (
      <div className='grid gap-1'>
        <span className='flex items-center gap-1'>
          <span className='break-all'>
            {b.email ?? <span className='text-muted-foreground'>-</span>}
          </span>
          <Button
            size='icon'
            variant='ghost'
            className='size-6 shrink-0'
            aria-label='แก้ไขอีเมล'
            onClick={start}
          >
            <Pencil className='size-3.5' />
          </Button>
        </span>
        {showResendHint && (
          <p className='text-xs text-muted-foreground'>
            กด “ส่งอีเมลอีกครั้ง” ด้านล่างเพื่อส่งอีเมลยืนยันไปที่อีเมลใหม่
          </p>
        )}
      </div>
    )

  return (
    <form
      className='grid gap-1.5'
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <Input
        type='email'
        autoFocus
        value={value}
        placeholder='เว้นว่างเพื่อลบอีเมล'
        aria-label='อีเมลลูกค้า'
        aria-invalid={!!error}
        disabled={update.isPending}
        onChange={(e) => {
          setValue(e.target.value)
          setError(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setEditing(false)
          }
        }}
        className='h-8'
      />
      {error && <p className='text-xs text-destructive'>{error}</p>}
      <div className='flex gap-2'>
        <Button
          type='submit'
          size='sm'
          className='h-7'
          disabled={update.isPending}
        >
          {update.isPending ? <Loader2 className='animate-spin' /> : <Check />}
          บันทึก
        </Button>
        <Button
          type='button'
          size='sm'
          variant='outline'
          className='h-7'
          disabled={update.isPending}
          onClick={() => setEditing(false)}
        >
          <X />
          ยกเลิก
        </Button>
      </div>
    </form>
  )
}
