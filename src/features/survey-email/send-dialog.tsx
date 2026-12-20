import { useDeferredValue, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { th } from 'date-fns/locale'
import {
  ClipboardList,
  Loader2,
  Mail,
  Send,
  ShieldAlert,
  Store,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useEmailStatus } from '@/features/email-test/api'
import {
  EmailFrame,
  type PreviewWidth,
  WidthPicker,
} from '@/features/email-test/email-frame'
import { useBookings, useLogoUrls } from '@/features/events/data/api'
import type { BookingWithDetails, McEvent } from '@/features/events/data/types'
import { liveState } from '@/features/surveys/components/live-state'
import {
  BLOCK_LABEL,
  STATUS_LABEL,
  useSurveyCounts,
  useSurveys,
} from '@/features/surveys/data/api'
import {
  sendSurveyBatch,
  type SurveySendResult,
  useRefreshAfterSend,
  useSurveyEmailPreview,
  useSurveyInvites,
} from './api'
import {
  chunk,
  INVITE_STATUS_LABEL,
  type InviteStatus,
  inviteRows,
  oneBookingPerEmail,
} from './status'

const when = (iso: string) =>
  format(new Date(iso), 'd MMM HH:mm', { locale: th })

const STATUS_STYLE: Record<InviteStatus, string> = {
  answered:
    'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  sent: 'border-sky-600 bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  failed: 'border-destructive bg-destructive/10 text-destructive',
  not_sent: 'border-zinc-300 text-muted-foreground',
  no_email: 'border-dashed border-zinc-300 text-muted-foreground',
}

const FILTERS: (InviteStatus | 'all')[] = [
  'all',
  'not_sent',
  'sent',
  'answered',
  'failed',
  'no_email',
]

const BATCH = 5

/** "ส่งแบบประเมิน" on the bookings page: pick a survey of the event, see who got it, send. */
export function SendSurveyButton({
  event,
}: {
  event: Pick<McEvent, 'id' | 'name'>
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size='sm' variant='outline' onClick={() => setOpen(true)}>
        <ClipboardList /> ส่งแบบประเมิน
      </Button>
      {open && (
        <SendSurveyDialog event={event} open={open} onOpenChange={setOpen} />
      )}
    </>
  )
}

function SendSurveyDialog({
  event,
  open,
  onOpenChange,
}: {
  event: Pick<McEvent, 'id' | 'name'>
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const surveys = useSurveys()
  const counts = useSurveyCounts()
  const mine = useMemo(
    () => (surveys.data ?? []).filter((s) => s.event_id === event.id),
    [surveys.data, event.id]
  )
  const [surveyId, setSurveyId] = useState<string | null>(null)
  const survey =
    mine.find((s) => s.id === surveyId) ??
    mine.find((s) => s.status === 'open') ??
    mine[0] ??
    null

  const bookings = useBookings({ eventId: event.id, status: 'confirmed' })
  const invites = useSurveyInvites(survey?.id ?? null)
  const status = useEmailStatus()
  const refresh = useRefreshAfterSend()

  const sorted = useMemo(
    () =>
      [...(bookings.data ?? [])].sort((a, b) =>
        (a.shop_name || a.customer_name).localeCompare(
          b.shop_name || b.customer_name,
          'th'
        )
      ),
    [bookings.data]
  )
  const rows = useMemo(
    () => inviteRows(sorted, survey ? (invites.data ?? []) : []),
    [sorted, invites.data, survey]
  )
  const countOf = (f: InviteStatus | 'all') =>
    f === 'all' ? rows.length : rows.filter((r) => r.status === f).length

  const [filter, setFilter] = useState<InviteStatus | 'all'>('all')
  const [selected, setSelected] = useState<Set<string> | null>(null)
  const [note, setNote] = useState('')
  const [tab, setTab] = useState('list')
  const [width, setWidth] = useState<PreviewWidth>('mobile')
  const [confirming, setConfirming] = useState(false)
  const [progress, setProgress] = useState<{
    done: number
    total: number
  } | null>(null)
  const [results, setResults] = useState<SurveySendResult[] | null>(null)

  // default: every booking not sent yet (reset when the survey changes)
  const defaultSel = useMemo(
    () =>
      new Set(
        rows.filter((r) => r.status === 'not_sent').map((r) => r.booking.id)
      ),
    [rows]
  )
  const sel = selected ?? defaultSel
  const toggle = (id: string, on: boolean) => {
    const n = new Set(sel)
    if (on) n.add(id)
    else n.delete(id)
    setSelected(n)
  }

  const shown = rows.filter((r) => filter === 'all' || r.status === filter)
  const sendable = shown.filter((r) => r.key)
  const allShownOn =
    sendable.length > 0 && sendable.every((r) => sel.has(r.booking.id))
  const toSend = oneBookingPerEmail(rows, sel)
  const resend = rows.some(
    (r) =>
      sel.has(r.booking.id) && (r.status === 'sent' || r.status === 'answered')
  )

  const remaining = status.data
    ? Math.max(0, status.data.daily_limit - status.data.today_sent)
    : null
  const blocked = survey
    ? liveState(survey, counts.data?.get(survey.id) ?? 0)
    : null
  const blockText = blocked ? BLOCK_LABEL[blocked] : null

  const previewBooking =
    rows.find((r) => sel.has(r.booking.id) && r.key)?.booking.id ??
    rows.find((r) => r.key)?.booking.id ??
    null
  const preview = useSurveyEmailPreview({
    surveyId: survey?.id ?? null,
    bookingId: previewBooking,
    lang: 'booking',
    note: useDeferredValue(note),
    enabled: tab === 'preview',
  })

  const run = async () => {
    if (!survey) return
    setConfirming(false)
    const batches = chunk(toSend, BATCH)
    const all: SurveySendResult[] = []
    setResults(null)
    setProgress({ done: 0, total: toSend.length })
    try {
      for (const ids of batches) {
        const r = await sendSurveyBatch({
          surveyId: survey.id,
          bookingIds: ids,
          note,
          resend,
        })
        all.push(...r.results)
        setProgress((p) => p && { ...p, done: p.done + ids.length })
        refresh()
        if (r.results.some((x) => x.reason?.startsWith('ครบโควตา'))) break
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ส่งไม่สำเร็จ')
    } finally {
      setProgress(null)
      setResults(all)
      setSelected(null)
      refresh()
      const ok = all.filter((x) => x.status === 'sent').length
      const red = all.filter((x) => x.status === 'redirected').length
      if (ok) toast.success(`ส่งแบบประเมินแล้ว ${ok} ฉบับ`)
      if (red) toast.info(`ส่งไปอีเมลทดสอบ ${red} ฉบับ (ไม่นับว่าส่งแล้ว)`)
    }
  }

  const summary = results && {
    sent: results.filter((r) => r.status === 'sent').length,
    redirected: results.filter((r) => r.status === 'redirected').length,
    failed: results.filter((r) => r.status === 'failed'),
    skipped: results.filter((r) => r.status === 'skipped'),
  }

  const logos = useLogoUrls(
    rows.map((r) => r.booking.logo_path).filter((p): p is string => !!p)
  )
  const sending = progress != null

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className='flex max-h-[92vh] flex-col gap-3 sm:max-w-3xl'>
        <DialogHeader>
          <DialogTitle>ส่งแบบประเมินทางอีเมล · {event.name}</DialogTitle>
          <DialogDescription>
            ส่งให้การจองที่ยืนยันแล้ว ร้านที่ใช้อีเมลเดียวกันได้ฉบับเดียว
            ลิงก์ในอีเมลเป็นลิงก์เฉพาะร้าน จึงรู้ว่าร้านไหนตอบแล้ว
          </DialogDescription>
        </DialogHeader>

        <div className='grid gap-3 overflow-y-auto pe-1'>
          <div className='grid gap-1.5'>
            <Label>แบบประเมิน</Label>
            {surveys.isLoading ? (
              <Loader2 className='animate-spin' />
            ) : mine.length === 0 ? (
              <p className='text-sm text-muted-foreground'>
                งานนี้ยังไม่มีแบบประเมิน สร้างได้ที่เมนู “แบบประเมิน”
              </p>
            ) : (
              <Select
                value={survey?.id}
                onValueChange={(v) => {
                  setSurveyId(v)
                  setSelected(null)
                  setResults(null)
                }}
                disabled={sending}
              >
                <SelectTrigger className='w-full'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mine.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.title || 'ไม่มีชื่อ'} ({STATUS_LABEL[s.status]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {survey && blockText && (
            <Alert className='border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'>
              <TriangleAlert />
              <AlertTitle>ยังส่งจริงไม่ได้: แบบประเมิน{blockText}</AlertTitle>
              <AlertDescription className='text-inherit'>
                ตั้งสถานะเป็น “เปิดรับ” ที่หน้าแบบประเมินก่อน
                ระหว่างนี้ดูตัวอย่างอีเมลได้
              </AlertDescription>
            </Alert>
          )}

          {status.data?.redirect_to && (
            <Alert
              variant='destructive'
              className='border-destructive bg-destructive/10'
            >
              <ShieldAlert />
              <AlertTitle>
                โหมดทดสอบเปิดอยู่: อีเมลทุกฉบับจะไปที่ {status.data.redirect_to}
              </AlertTitle>
              <AlertDescription>
                ร้านจะไม่ได้รับอีเมลจริง และระบบจะไม่นับว่า “ส่งแล้ว” ลบ
                EMAIL_REDIRECT_TO แล้วค่อยส่งจริงอีกครั้ง
              </AlertDescription>
            </Alert>
          )}

          <Tabs value={tab} onValueChange={setTab} className='gap-3'>
            <TabsList>
              <TabsTrigger value='list'>
                รายชื่อร้าน ({rows.length})
              </TabsTrigger>
              <TabsTrigger value='preview'>ตัวอย่างอีเมล</TabsTrigger>
            </TabsList>

            <TabsContent value='list' className='grid gap-2'>
              <div className='flex flex-wrap gap-1'>
                {FILTERS.map((f) => (
                  <Button
                    key={f}
                    type='button'
                    size='sm'
                    variant={filter === f ? 'default' : 'outline'}
                    onClick={() => setFilter(f)}
                  >
                    {f === 'all' ? 'ทั้งหมด' : INVITE_STATUS_LABEL[f]}{' '}
                    <span className='tabular-nums opacity-70'>
                      {countOf(f)}
                    </span>
                  </Button>
                ))}
              </div>
              <div className='overflow-hidden rounded-md border'>
                <div className='flex items-center gap-3 border-b bg-muted/40 px-3 py-2 text-sm'>
                  <Checkbox
                    checked={allShownOn}
                    disabled={!sendable.length || sending}
                    onCheckedChange={(v) => {
                      const n = new Set(sel)
                      for (const r of sendable)
                        if (v) n.add(r.booking.id)
                        else n.delete(r.booking.id)
                      setSelected(n)
                    }}
                    aria-label='เลือกทั้งหมดที่แสดง'
                  />
                  <span className='text-muted-foreground'>
                    เลือก {sel.size} รายการ · จะส่ง {toSend.length} อีเมล
                  </span>
                </div>
                <div className='max-h-[44vh] divide-y overflow-y-auto'>
                  {bookings.isLoading && (
                    <div className='p-6 text-center'>
                      <Loader2 className='mx-auto animate-spin' />
                    </div>
                  )}
                  {!bookings.isLoading && shown.length === 0 && (
                    <p className='p-6 text-center text-sm text-muted-foreground'>
                      ไม่มีรายการ
                    </p>
                  )}
                  {shown.map((r) => (
                    <ShopRow
                      key={r.booking.id}
                      b={r.booking}
                      status={r.status}
                      invite={r.invite}
                      logo={
                        r.booking.logo_path
                          ? logos.data?.get(r.booking.logo_path)
                          : undefined
                      }
                      checked={sel.has(r.booking.id)}
                      disabled={!r.key || sending}
                      onCheck={(v) => toggle(r.booking.id, v)}
                    />
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value='preview' className='grid gap-2'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <p className='text-sm text-muted-foreground'>
                  ตัวอย่างของร้านแรกที่เลือก ในภาษาที่ร้านจองไว้
                </p>
                <WidthPicker value={width} onChange={setWidth} />
              </div>
              {previewBooking ? (
                <EmailFrame
                  data={preview.data}
                  loading={preview.isFetching}
                  error={preview.error}
                  width={width}
                  height={560}
                />
              ) : (
                <p className='text-sm text-muted-foreground'>
                  ไม่มีร้านที่มีอีเมลให้ดูตัวอย่าง
                </p>
              )}
            </TabsContent>
          </Tabs>

          <div className='grid gap-1.5'>
            <Label htmlFor='sv-note'>ข้อความเพิ่มเติม (ไม่บังคับ)</Label>
            <Textarea
              id='sv-note'
              rows={2}
              maxLength={1000}
              value={note}
              disabled={sending}
              placeholder='เช่น ตอบภายใน 31 ธ.ค. ลุ้นรับส่วนลดค่าบูธงานหน้า'
              onChange={(e) => setNote(e.target.value)}
            />
            <p className='text-xs text-muted-foreground'>
              แสดงใต้คำขอบคุณ เหมือนกันทุกภาษา ดูได้ที่แท็บตัวอย่างอีเมล
            </p>
          </div>

          {progress && (
            <div className='grid gap-1'>
              <div className='h-2 overflow-hidden rounded-full bg-muted'>
                <div
                  className='h-full bg-primary transition-all'
                  style={{
                    width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`,
                  }}
                />
              </div>
              <p className='text-sm text-muted-foreground'>
                กำลังส่ง {progress.done} / {progress.total}
              </p>
            </div>
          )}

          {summary && (
            <div className='rounded-md border px-3 py-2 text-sm'>
              <p className='font-medium'>
                ส่งแล้ว {summary.sent} ฉบับ
                {summary.redirected > 0 &&
                  ` · ไปอีเมลทดสอบ ${summary.redirected}`}
                {summary.failed.length > 0 &&
                  ` · ไม่สำเร็จ ${summary.failed.length}`}
                {summary.skipped.length > 0 &&
                  ` · ข้าม ${summary.skipped.length}`}
              </p>
              {[...summary.failed, ...summary.skipped].slice(0, 8).map((r) => (
                <p key={r.booking_id} className='text-xs text-muted-foreground'>
                  {rows.find((x) => x.booking.id === r.booking_id)?.booking
                    .shop_name ??
                    r.email_key ??
                    '-'}
                  : {r.reason}
                </p>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className='items-center gap-2 sm:justify-between'>
          <p className='text-sm text-muted-foreground'>
            {remaining != null &&
              `วันนี้ส่งได้อีก ${remaining} / ${status.data?.daily_limit} ฉบับ`}
            {remaining != null && toSend.length > remaining && (
              <span className='block text-amber-700 dark:text-amber-400'>
                เกินโควตา: จะส่ง {remaining} ฉบับก่อน ที่เหลือส่งต่อพรุ่งนี้
              </span>
            )}
          </p>
          <div className='flex gap-2'>
            <Button
              variant='outline'
              disabled={sending}
              onClick={() => onOpenChange(false)}
            >
              ปิด
            </Button>
            <Button
              disabled={
                !survey ||
                !!blockText ||
                toSend.length === 0 ||
                sending ||
                remaining === 0
              }
              onClick={() => setConfirming(true)}
            >
              {sending ? <Loader2 className='animate-spin' /> : <Send />}
              ส่ง {toSend.length} อีเมล
            </Button>
          </div>
        </DialogFooter>

        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`ส่งแบบประเมินให้ ${toSend.length} อีเมล?`}
          desc={
            <>
              “{survey?.title}” ถึงร้านที่เลือก
              {resend && ' (มีร้านที่เคยได้รับแล้ว จะได้รับอีกครั้ง)'}
              {status.data?.redirect_to &&
                ` · โหมดทดสอบ: ทุกฉบับไปที่ ${status.data.redirect_to}`}
            </>
          }
          confirmText='ส่งเลย'
          handleConfirm={() => void run()}
        />
      </DialogContent>
    </Dialog>
  )
}

function ShopRow({
  b,
  status,
  invite,
  logo,
  checked,
  disabled,
  onCheck,
}: {
  b: BookingWithDetails
  status: InviteStatus
  invite: ReturnType<typeof inviteRows>[number]['invite']
  logo: string | undefined
  checked: boolean
  disabled: boolean
  onCheck: (v: boolean) => void
}) {
  const booths = b.booking_tables
    .map((t) => t.table?.code)
    .filter(Boolean)
    .sort((x, y) => String(x).localeCompare(String(y), 'th', { numeric: true }))
    .join(', ')
  const detail =
    status === 'answered' && invite?.responded_at
      ? `ตอบเมื่อ ${when(invite.responded_at)}`
      : status === 'sent' && invite?.sent_at
        ? `ส่งเมื่อ ${when(invite.sent_at)}${invite.send_count > 1 ? ` (${invite.send_count} ครั้ง)` : ''}`
        : status === 'failed'
          ? invite?.last_error
          : invite?.last_status === 'redirected' && invite.last_attempt_at
            ? `ส่งไปอีเมลทดสอบเมื่อ ${when(invite.last_attempt_at)}`
            : null
  return (
    <label
      className={cn(
        'flex items-center gap-3 px-3 py-2',
        disabled ? 'opacity-70' : 'cursor-pointer hover:bg-muted/40'
      )}
    >
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheck(!!v)}
      />
      <div className='flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-white'>
        {logo ? (
          <img src={logo} alt='' className='size-full object-contain' />
        ) : (
          <Store className='size-4 text-zinc-400' />
        )}
      </div>
      <div className='min-w-0 flex-1'>
        <div className='truncate font-medium'>
          {b.shop_name || b.customer_name}
        </div>
        <div className='truncate text-xs text-muted-foreground'>
          {booths || '-'} · {b.email || 'ไม่มีอีเมล'}
        </div>
      </div>
      <div className='flex shrink-0 flex-col items-end gap-0.5 text-end'>
        <Badge variant='outline' className={STATUS_STYLE[status]}>
          {status === 'sent' || status === 'answered' ? <Mail /> : null}
          {INVITE_STATUS_LABEL[status]}
        </Badge>
        {detail && (
          <span
            className='max-w-56 truncate text-xs text-muted-foreground'
            title={detail}
          >
            {detail}
          </span>
        )}
      </div>
    </label>
  )
}
