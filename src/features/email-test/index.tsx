import { useDeferredValue, useState } from 'react'
import { format } from 'date-fns'
import {
  ClipboardList,
  Info,
  Languages,
  Loader2,
  Mail,
  MailWarning,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { LOCALE_NAME_TH, LOCALE_SHORT, LOCALES } from '@/lib/i18n/locales'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useSession } from '@/features/auth/admin-auth'
import { AdminPage } from '@/features/events/components/admin-page'
import { useEvents } from '@/features/events/data/api'
import { bookingStatusLabel } from '@/features/events/data/constants'
import type { BookingStatus } from '@/features/events/data/types'
import {
  useSurveyEmailPreview,
  useSurveyTestEmail,
} from '@/features/survey-email/api'
import { STATUS_LABEL, useSurveys } from '@/features/surveys/data/api'
import {
  defaultTemplates,
  type EmailLog,
  type EmailLang,
  type EmailTemplateId,
  type SendResult,
  useBookingOptions,
  useEmailPreview,
  useEmailStatus,
  useTestEmail,
} from './api'
import { EmailFrame, type PreviewWidth, WidthPicker } from './email-frame'

const dt = (s?: string | null) =>
  s ? format(new Date(s), 'd MMM yyyy HH:mm:ss') : '-'

const verified = (s?: string) => s === 'verified'

type MailKind = 'booking' | 'survey'

export function EmailTest() {
  const [mail, setMail] = useState<MailKind>('booking')
  const [bookingId, setBookingId] = useState<string | null>(null)
  const [template, setTemplate] = useState<EmailTemplateId>('mayucard7')
  const [lang, setLang] = useState<EmailLang>('booking')
  const [surveyId, setSurveyId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const survey = { surveyId, onSurvey: setSurveyId, note, onNote: setNote }
  return (
    <AdminPage
      title='ทดสอบอีเมล'
      desc='สถานะโดเมนใน Resend ดูตัวอย่างอีเมลยืนยันการจองและอีเมลแบบประเมิน ส่งทดสอบ และดูประวัติการส่ง'
    >
      <RedirectBanner />
      <div className='grid gap-4 lg:grid-cols-2'>
        <DomainCard />
        <TestSendCard
          mail={mail}
          onMail={setMail}
          bookingId={bookingId}
          onBooking={setBookingId}
          template={template}
          onTemplate={setTemplate}
          lang={lang}
          onLang={setLang}
          {...survey}
        />
      </div>
      <PreviewCard
        mail={mail}
        bookingId={bookingId}
        template={template}
        lang={lang}
        onLang={setLang}
        surveyId={surveyId}
        note={note}
      />
      <LogsCard />
    </AdminPage>
  )
}

/* ------------------------------------------------------------ redirect */

function RedirectBanner() {
  const { data } = useEmailStatus()
  if (!data?.redirect_to) return null
  return (
    <Alert
      variant='destructive'
      className='mb-4 border-destructive bg-destructive/10'
    >
      <ShieldAlert />
      <AlertTitle>อีเมลทุกฉบับถูกส่งไปที่ {data.redirect_to}</AlertTitle>
      <AlertDescription>
        EMAIL_REDIRECT_TO เปิดอยู่ ลูกค้าจะไม่ได้รับอีเมลจริง
        หัวเรื่องจะขึ้นต้นด้วย [ถึง: อีเมลจริง] ลบ secret
        นี้ก่อนเปิดให้ลูกค้าจริงจอง
      </AlertDescription>
    </Alert>
  )
}

/* ------------------------------------------------------------ domain */

function DomainCard() {
  const { data, isLoading, isFetching, error, refetch } = useEmailStatus()
  const d = data?.domain

  return (
    <Card>
      <CardHeader className='flex flex-row items-start justify-between gap-2'>
        <div className='grid gap-1.5'>
          <CardTitle>โดเมน {data?.domain_name ?? 'event.impiko.com'}</CardTitle>
          <CardDescription>
            ผู้ส่ง: {data?.from ?? '-'} · รีเฟรชเองทุก 1 นาที
          </CardDescription>
        </div>
        <Button
          size='sm'
          variant='outline'
          onClick={() => refetch()}
          disabled={isFetching}
        >
          {isFetching ? <Loader2 className='animate-spin' /> : <RefreshCw />}
          รีเฟรช
        </Button>
      </CardHeader>
      <CardContent className='grid gap-4'>
        {isLoading && <Skeleton className='h-40' />}
        {error && (
          <Alert variant='destructive'>
            <ShieldAlert />
            <AlertTitle>เรียก send-booking-email ไม่ได้</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}
        {data?.domain_error && (
          <Alert variant='destructive'>
            <MailWarning />
            <AlertTitle>อ่านสถานะโดเมนไม่ได้</AlertTitle>
            <AlertDescription>{data.domain_error}</AlertDescription>
          </Alert>
        )}
        {data && (
          <div className='grid grid-cols-2 gap-3'>
            <div className='rounded-md border p-2'>
              <div className='text-xs text-muted-foreground'>สถานะโดเมน</div>
              <div
                className={cn(
                  'flex items-center gap-1 font-semibold',
                  verified(d?.status)
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                )}
              >
                {verified(d?.status) ? (
                  <ShieldCheck className='size-4' />
                ) : (
                  <ShieldAlert className='size-4' />
                )}
                {d?.status ?? '-'}
              </div>
            </div>
            <div className='rounded-md border p-2'>
              <div className='text-xs text-muted-foreground'>ส่งวันนี้</div>
              <div
                className={cn(
                  'font-semibold tabular-nums',
                  data.today_sent >= data.daily_limit * 0.8 &&
                    'text-destructive'
                )}
              >
                {data.today_sent} / {data.daily_limit} ฉบับ
              </div>
            </div>
          </div>
        )}
        {d?.records && d.records.length > 0 && (
          <div className='overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ประเภท</TableHead>
                  <TableHead>ชื่อ</TableHead>
                  <TableHead>ค่า</TableHead>
                  <TableHead>สถานะ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.records.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell className='whitespace-nowrap'>
                      {r.record} · {r.type}
                    </TableCell>
                    <TableCell className='font-mono text-xs break-all'>
                      {r.name}
                    </TableCell>
                    <TableCell className='max-w-56 font-mono text-xs break-all'>
                      {r.priority != null && `${r.priority} `}
                      {r.value}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={verified(r.status) ? 'default' : 'outline'}
                        className={cn(
                          verified(r.status)
                            ? 'bg-emerald-600 text-white'
                            : 'border-amber-500 text-amber-700 dark:text-amber-400'
                        )}
                      >
                        {verified(r.status) ? 'verified' : r.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------ test send */

function BookingPicker({
  value,
  onChange,
}: {
  value: string | null
  onChange: (id: string) => void
}) {
  const { data, isLoading } = useBookingOptions()
  return (
    <Select value={value ?? undefined} onValueChange={onChange}>
      <SelectTrigger className='w-full'>
        <SelectValue placeholder={isLoading ? 'กำลังโหลด…' : 'เลือกการจอง'} />
      </SelectTrigger>
      <SelectContent>
        {data?.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            {b.booking_no} · {b.shop_name || b.customer_name}
            {b.event ? ` · ${b.event.name}` : ''} (
            {bookingStatusLabel[b.status as BookingStatus] ?? b.status})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function TemplatePicker({
  value,
  onChange,
}: {
  value: EmailTemplateId
  onChange: (id: EmailTemplateId) => void
}) {
  const { data } = useEmailStatus()
  const options = data?.templates?.length ? data.templates : defaultTemplates
  return (
    <Select value={value} onValueChange={(v) => onChange(v as EmailTemplateId)}>
      <SelectTrigger className='w-full'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((t) => (
          <SelectItem key={t.id} value={t.id}>
            {t.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const LANG_OPTIONS: { value: EmailLang; label: string; title: string }[] = [
  {
    value: 'booking',
    label: 'ตามการจอง',
    title: 'ใช้ภาษาที่ลูกค้าเลือกตอนจอง (เหมือนอีเมลจริง)',
  },
  ...LOCALES.map((l) => ({
    value: l,
    label: LOCALE_SHORT[l],
    title: `ภาษา${LOCALE_NAME_TH[l]}`,
  })),
]

/** ตามการจอง / TH / EN / 繁中: which language's template to preview and test-send. */
function LangPicker({
  value,
  onChange,
}: {
  value: EmailLang
  onChange: (l: EmailLang) => void
}) {
  return (
    <div className='flex flex-wrap gap-1' role='group' aria-label='ภาษาอีเมล'>
      {LANG_OPTIONS.map((o) => (
        <Button
          key={o.value}
          type='button'
          size='sm'
          title={o.title}
          variant={value === o.value ? 'default' : 'outline'}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.value !== 'booking' && <Languages />}
          {o.label}
        </Button>
      ))}
    </div>
  )
}

const MAIL_OPTIONS: { value: MailKind; label: string; icon: typeof Mail }[] = [
  { value: 'booking', label: 'ยืนยันการจอง', icon: Mail },
  { value: 'survey', label: 'แบบประเมิน', icon: ClipboardList },
]

function MailPicker({
  value,
  onChange,
}: {
  value: MailKind
  onChange: (m: MailKind) => void
}) {
  return (
    <div className='flex flex-wrap gap-1' role='group' aria-label='ประเภทอีเมล'>
      {MAIL_OPTIONS.map((o) => (
        <Button
          key={o.value}
          type='button'
          size='sm'
          variant={value === o.value ? 'default' : 'outline'}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          <o.icon />
          {o.label}
        </Button>
      ))}
    </div>
  )
}

type SurveyProps = {
  surveyId: string | null
  onSurvey: (id: string) => void
  note: string
  onNote: (n: string) => void
}

function TestSendCard({
  mail,
  onMail,
  bookingId,
  onBooking,
  template,
  onTemplate,
  lang,
  onLang,
  surveyId,
  onSurvey,
  note,
  onNote,
}: {
  mail: MailKind
  onMail: (m: MailKind) => void
  bookingId: string | null
  onBooking: (id: string) => void
  template: EmailTemplateId
  onTemplate: (id: EmailTemplateId) => void
  lang: EmailLang
  onLang: (l: EmailLang) => void
} & SurveyProps) {
  const { user } = useSession()
  const [to, setTo] = useState<string | null>(null)
  const address = to ?? user?.email ?? ''
  const isSurvey = mail === 'survey'
  const send = useTestEmail()
  const sendSurvey = useSurveyTestEmail()
  // shares the cache with PreviewCard, so no extra request
  const preview = useEmailPreview(isSurvey ? null : bookingId, template, lang)
  const surveyPreview = useSurveyEmailPreview({
    surveyId,
    bookingId,
    lang,
    note: useDeferredValue(note),
    enabled: isSurvey,
  })
  const missing =
    (isSurvey ? surveyPreview.data?.missing : preview.data?.missing) ?? []
  const pending = send.isPending || sendSurvey.isPending

  const done = {
    onSuccess: (r: SendResult) =>
      r.ok
        ? toast.success(`ส่งทดสอบไปที่ ${r.to} แล้ว`)
        : toast.error(r.error ?? 'ส่งไม่สำเร็จ'),
    onError: (err: Error) => toast.error(err.message),
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isSurvey && !surveyId) return toast.error('เลือกแบบประเมินก่อน')
    if (!bookingId) return toast.error('เลือกการจองก่อน')
    if (!address.trim()) return toast.error('ใส่อีเมลปลายทาง')
    if (isSurvey && surveyId)
      sendSurvey.mutate(
        { surveyId, bookingId, to: address.trim(), lang, note },
        done
      )
    else send.mutate({ bookingId, to: address.trim(), template, lang }, done)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>ส่งอีเมลทดสอบ</CardTitle>
        <CardDescription>
          ใช้ข้อมูลการจองจริง หัวเรื่องขึ้นต้นด้วย [ทดสอบ]
          ไม่เปลี่ยนสถานะอีเมลของการจอง
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className='grid gap-4'>
          <div className='grid gap-2'>
            <Label>ประเภทอีเมล</Label>
            <MailPicker value={mail} onChange={onMail} />
          </div>
          {isSurvey ? (
            <>
              <div className='grid gap-2'>
                <Label>แบบประเมิน</Label>
                <SurveyPicker value={surveyId} onChange={onSurvey} />
                <p className='flex items-start gap-1.5 text-xs text-muted-foreground'>
                  <Info className='mt-0.5 size-3.5 shrink-0' />
                  อีเมลทดสอบใช้ลิงก์ทั่วไปของแบบประเมิน ถ้ากดเข้าไปตอบ
                  คำตอบจะไม่ผูกกับร้าน ส่งจริงได้ที่หน้าการจองและสลิป
                </p>
              </div>
              <div className='grid gap-2'>
                <Label htmlFor='survey-note'>
                  ข้อความเพิ่มเติม (ไม่บังคับ)
                </Label>
                <Textarea
                  id='survey-note'
                  rows={3}
                  maxLength={1000}
                  value={note}
                  placeholder='เช่น ตอบภายใน 31 ธ.ค. ลุ้นรับส่วนลดค่าบูธงานหน้า'
                  onChange={(e) => onNote(e.target.value)}
                />
              </div>
            </>
          ) : (
            <div className='grid gap-2'>
              <Label>แบบอีเมล</Label>
              <TemplatePicker value={template} onChange={onTemplate} />
              <p className='flex items-start gap-1.5 text-xs text-muted-foreground'>
                <Info className='mt-0.5 size-3.5 shrink-0' />
                อีเมลจริงที่ส่งถึงลูกค้ายังใช้แบบเดิม จนกว่าจะสั่งเปลี่ยน
              </p>
            </div>
          )}
          <div className='grid gap-2'>
            <Label>ภาษาอีเมล</Label>
            <LangPicker value={lang} onChange={onLang} />
            <p className='flex items-start gap-1.5 text-xs text-muted-foreground'>
              <Info className='mt-0.5 size-3.5 shrink-0' />
              อีเมลจริงส่งเป็นภาษาที่ลูกค้าเลือกตอนจอง
              เปลี่ยนได้ในหน้ารายละเอียดการจอง
            </p>
          </div>
          <div className='grid gap-2'>
            <Label>การจอง</Label>
            <BookingPicker value={bookingId} onChange={onBooking} />
          </div>
          <div className='grid gap-2'>
            <Label htmlFor='email-to'>ส่งไปที่</Label>
            <Input
              id='email-to'
              type='email'
              value={address}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          {missing.length > 0 && (
            <Alert className='border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'>
              <TriangleAlert />
              <AlertDescription className='text-inherit'>
                ข้อมูลที่ต้องใช้ยังไม่ครบ: {missing.join(', ')}
              </AlertDescription>
            </Alert>
          )}
          <Button
            type='submit'
            disabled={
              pending ||
              !bookingId ||
              (isSurvey && !surveyId) ||
              missing.length > 0
            }
          >
            {pending ? <Loader2 className='animate-spin' /> : <Send />}
            ส่งทดสอบ
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------ preview */

function PreviewCard({
  mail,
  bookingId,
  template,
  lang,
  onLang,
  surveyId,
  note,
}: {
  mail: MailKind
  bookingId: string | null
  template: EmailTemplateId
  lang: EmailLang
  onLang: (l: EmailLang) => void
  surveyId: string | null
  note: string
}) {
  const isSurvey = mail === 'survey'
  const booking = useEmailPreview(isSurvey ? null : bookingId, template, lang)
  const survey = useSurveyEmailPreview({
    surveyId,
    bookingId,
    lang,
    note: useDeferredValue(note),
    enabled: isSurvey,
  })
  const q = isSurvey ? survey : booking
  const [width, setWidth] = useState<PreviewWidth>('mobile')
  const hint = !bookingId
    ? 'เลือกการจองเพื่อดูตัวอย่าง'
    : isSurvey && !surveyId
      ? 'เลือกแบบประเมินเพื่อดูตัวอย่าง'
      : null
  return (
    <Card>
      <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-2'>
        <div className='grid gap-1.5'>
          <CardTitle>
            ตัวอย่างอีเมล{isSurvey ? 'แบบประเมิน' : 'ยืนยันการจอง'}
          </CardTitle>
          {hint && <CardDescription>{hint}</CardDescription>}
          <LangPicker value={lang} onChange={onLang} />
        </div>
        <WidthPicker value={width} onChange={setWidth} />
      </CardHeader>
      <CardContent>
        {!hint && (
          <EmailFrame
            data={q.data}
            loading={q.isFetching}
            error={q.error}
            width={width}
          />
        )}
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------ survey picker */

function SurveyPicker({
  value,
  onChange,
}: {
  value: string | null
  onChange: (id: string) => void
}) {
  const { data, isLoading } = useSurveys()
  const events = useEvents()
  const eventName = new Map((events.data ?? []).map((e) => [e.id, e.name]))
  return (
    <Select value={value ?? undefined} onValueChange={onChange}>
      <SelectTrigger className='w-full'>
        <SelectValue
          placeholder={isLoading ? 'กำลังโหลด…' : 'เลือกแบบประเมิน'}
        />
      </SelectTrigger>
      <SelectContent>
        {data?.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.title || 'ไม่มีชื่อ'}
            {eventName.get(s.event_id)
              ? ` · ${eventName.get(s.event_id)}`
              : ''}{' '}
            ({STATUS_LABEL[s.status]})
          </SelectItem>
        ))}
        {data?.length === 0 && (
          <div className='px-2 py-1.5 text-sm text-muted-foreground'>
            ยังไม่มีแบบประเมิน
          </div>
        )}
      </SelectContent>
    </Select>
  )
}

/* ------------------------------------------------------------ logs */

const kindLabel: Record<EmailLog['kind'], string> = {
  confirmation: 'ยืนยันอัตโนมัติ',
  resend: 'ส่งอีกครั้ง',
  test: 'ทดสอบ',
  partial: 'รับชำระบางส่วน',
  received: 'รับการจอง (รอชำระ)',
  survey: 'แบบประเมิน',
  survey_test: 'ทดสอบแบบประเมิน',
}

function LogsCard() {
  const { data, isLoading } = useEmailStatus()
  return (
    <Card>
      <CardHeader>
        <CardTitle>ส่งล่าสุด 20 ฉบับ</CardTitle>
        <CardDescription>
          วันนี้ส่งแล้ว {data?.today_sent ?? 0} / {data?.daily_limit ?? 100}{' '}
          ฉบับ (โควตาฟรีของ Resend ต่อวัน)
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <Skeleton className='h-40' />}
        {data && data.logs.length === 0 && (
          <p className='text-sm text-muted-foreground'>ยังไม่มีการส่งอีเมล</p>
        )}
        {data && data.logs.length > 0 && (
          <div className='overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>เวลา</TableHead>
                  <TableHead>ประเภท</TableHead>
                  <TableHead>การจอง</TableHead>
                  <TableHead>ส่งถึง</TableHead>
                  <TableHead>ผล</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className='whitespace-nowrap'>
                      {dt(l.created_at)}
                    </TableCell>
                    <TableCell>{kindLabel[l.kind]}</TableCell>
                    <TableCell>{l.booking?.booking_no ?? '-'}</TableCell>
                    <TableCell className='text-xs'>
                      {l.to_email ?? '-'}
                      {l.intended_email && l.intended_email !== l.to_email && (
                        <div className='text-muted-foreground'>
                          (ตั้งใจส่ง {l.intended_email})
                        </div>
                      )}
                    </TableCell>
                    <TableCell className='max-w-72'>
                      {l.status === 'sent' ? (
                        <span className='font-medium text-emerald-700 dark:text-emerald-400'>
                          ส่งแล้ว
                        </span>
                      ) : (
                        <span className='text-destructive'>
                          ไม่สำเร็จ: {l.error}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
