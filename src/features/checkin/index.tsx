import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { zipSync } from 'fflate'
import {
  CheckCircle2,
  FileDown,
  Loader2,
  QrCode,
  ScanLine,
  Search,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AdminPage } from '@/features/events/components/admin-page'
import { useEvents, useLogoUrls } from '@/features/events/data/api'
import type { McEvent } from '@/features/events/data/types'
import {
  bookingByToken,
  clearTrial,
  useCheckinBookings,
  useCheckins,
  useRefreshCheckins,
} from './api'
import { CheckinDialog } from './checkin-dialog'
import {
  type DayKey,
  dayLabel,
  dayShort,
  defaultDay,
  eventDays,
  TRIAL,
  timeOf,
} from './days'
import { qrCardPng, safeName, tokenFromScan } from './qr'
import { type CheckinRow, checkinRows, checkinStats, matches } from './rows'
import { QrScanner } from './scanner'
import { buildSheetPdf } from './sheet'
import { ShopLogo } from './shop-logo'

type Filter = 'all' | 'came' | 'missing'

const thDate = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'Asia/Bangkok',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** '19–20 ธันวาคม 2569' */
function eventDatesText(e: Pick<McEvent, 'starts_at' | 'ends_at'>) {
  const days = eventDays(e.starts_at, e.ends_at)
  if (!days.length) return null
  const parts = (k: string) => thDate.formatToParts(new Date(`${k}T05:00:00Z`))
  const a = parts(days[0])
  const b = parts(days[days.length - 1])
  const get = (p: Intl.DateTimeFormatPart[], t: string) =>
    p.find((x) => x.type === t)?.value ?? ''
  if (days.length === 1) return thDate.format(new Date(`${days[0]}T05:00:00Z`))
  if (get(a, 'month') === get(b, 'month') && get(a, 'year') === get(b, 'year'))
    return `${get(a, 'day')}–${get(b, 'day')} ${get(a, 'month')} ${get(a, 'year')}`
  return `${thDate.format(new Date(`${days[0]}T05:00:00Z`))} – ${thDate.format(new Date(`${days[days.length - 1]}T05:00:00Z`))}`
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 60_000)
}

/** Back office "เช็คอินร้านค้า" (Army 2026-12-21). */
export function ShopCheckin() {
  const search = useSearch({ from: '/admin/_authenticated/checkin/' })
  const navigate = useNavigate()
  const events = useEvents()
  const [picked, setPicked] = useState<string | null>(null)
  const eventId = picked ?? events.data?.[0]?.id ?? null
  const event = events.data?.find((e) => e.id === eventId)
  const days = useMemo(
    () => (event ? eventDays(event.starts_at, event.ends_at) : []),
    [event]
  )
  const [dayPick, setDayPick] = useState<{ event: string; day: DayKey } | null>(
    null
  )
  const day =
    dayPick && dayPick.event === eventId ? dayPick.day : defaultDay(days)
  const setDay = (d: DayKey) =>
    eventId && setDayPick({ event: eventId, day: d })

  const bookings = useCheckinBookings(eventId)
  const checkins = useCheckins(eventId)
  const refresh = useRefreshCheckins()
  const rows = useMemo(
    () => checkinRows(bookings.data ?? [], checkins.data ?? [], day),
    [bookings.data, checkins.data, day]
  )
  const stats = checkinStats(rows)
  const logos = useLogoUrls(
    rows.map((r) => r.booking.logo_path).filter((p): p is string => !!p)
  )
  const logoUrl = (r: CheckinRow) =>
    r.booking.logo_path ? logos.data?.get(r.booking.logo_path) : undefined

  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const shown = rows.filter(
    (r) =>
      matches(r, q) && (filter === 'all' || (filter === 'came') === !!r.checkin)
  )

  // the open check-in form
  const [open, setOpen] = useState<{
    bookingId: string
    method: 'scan' | 'manual'
  } | null>(null)
  const openRow = open
    ? (rows.find((r) => r.booking.id === open.bookingId) ?? null)
    : null
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  /** A scanned / linked token: find its shop, switch to its event if needed, open the form. */
  const openToken = async (token: string) => {
    const inList = rows.find((r) => r.booking.checkin_token === token)
    if (inList) {
      setOpen({ bookingId: inList.booking.id, method: 'scan' })
      return
    }
    try {
      const b = await bookingByToken(token)
      if (!b) {
        toast.error('ไม่พบร้านค้าของ QR นี้')
        return
      }
      if (b.status !== 'confirmed') {
        toast.error(
          `${b.shop_name || b.customer_name}: การจองยังไม่ได้ยืนยัน เช็คอินไม่ได้`
        )
        return
      }
      if (b.event_id !== eventId) {
        const other = events.data?.find((e) => e.id === b.event_id)
        toast.info(
          `QR นี้เป็นร้านของงาน ${other?.name ?? 'อื่น'} สลับไปงานนั้นแล้ว`
        )
        setPicked(b.event_id)
      }
      setOpen({ bookingId: b.id, method: 'scan' })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'อ่าน QR ไม่สำเร็จ')
    }
  }

  // opened from a phone camera: /admin/checkin?t=<token>
  const linkToken = search.t ? tokenFromScan(search.t) : null
  useEffect(() => {
    if (!linkToken || !events.data) return
    // after this render: the form opens once the list has the shop
    Promise.resolve().then(() => openToken(linkToken))
    navigate({ to: '/admin/checkin', search: {}, replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkToken, events.data])

  const onScan = (text: string) => {
    const t = tokenFromScan(text)
    if (!t) {
      toast.error('QR นี้ไม่ใช่ QR เช็คอินร้านค้า')
      return
    }
    openToken(t)
  }

  const pdf = async (kind: 'blank' | 'summary') => {
    if (!event) return
    setBusy(kind)
    try {
      const sheetRows = checkinRows(
        bookings.data ?? [],
        checkins.data ?? [],
        day
      )
      const blob = await buildSheetPdf({
        event: {
          name: event.name,
          venue: event.venue,
          logoUrl: event.logo_url,
          dates: eventDatesText(event),
        },
        kind:
          kind === 'blank'
            ? { kind: 'blank', day }
            : { kind: 'summary', days: day === TRIAL ? [TRIAL] : days },
        rows: sheetRows,
        logoUrls: logos.data ?? new Map(),
      })
      const slug = (event.slug || 'event').replace(/[^a-z0-9-]+/gi, '-')
      download(
        blob,
        `checkin-${slug}-${kind === 'blank' ? `blank-${day}` : day === TRIAL ? 'trial' : 'summary'}.pdf`
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ทำ PDF ไม่สำเร็จ')
    } finally {
      setBusy(null)
    }
  }

  const qrZip = async () => {
    if (!event || !rows.length) return
    setBusy('zip')
    try {
      const files: Record<string, Uint8Array> = {}
      for (const r of rows) {
        const png = await qrCardPng({
          token: r.booking.checkin_token,
          name: r.name,
          codes: r.codesText,
          bookingNo: r.booking.booking_no,
        })
        let name = `${String(r.no).padStart(3, '0')} ${safeName(r.codesText)} ${safeName(r.name)}.png`
        if (files[name])
          name = name.replace('.png', ` ${r.booking.booking_no}.png`)
        files[name] = new Uint8Array(await png.arrayBuffer())
      }
      const zip = zipSync(files, { level: 0 })
      const slug = (event.slug || 'event').replace(/[^a-z0-9-]+/gi, '-')
      download(
        new Blob([zip as BlobPart], { type: 'application/zip' }),
        `checkin-qr-${slug}.zip`
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ทำไฟล์ QR ไม่สำเร็จ')
    } finally {
      setBusy(null)
    }
  }

  const doClear = async () => {
    if (!eventId) return
    setBusy('clear')
    try {
      const n = await clearTrial(eventId)
      toast.success(`ล้างข้อมูลทดลองแล้ว ${n} รายการ`)
      setConfirmClear(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ล้างไม่สำเร็จ')
    } finally {
      setBusy(null)
      refresh(eventId)
    }
  }

  const loading = events.isLoading || bookings.isLoading || checkins.isLoading
  const error = bookings.error ?? checkins.error

  return (
    <AdminPage
      title='เช็คอินร้านค้า'
      desc='สแกน QR ของร้านที่จุดลงทะเบียน = ร้านลงชื่อว่ามางานแล้ว · เช็คอินแยกแต่ละวัน ป้ายร้านรับครั้งเดียวต่องาน'
    >
      <div className='flex flex-wrap items-center gap-2'>
        <Select
          value={eventId ?? ''}
          onValueChange={(v) => {
            setPicked(v)
            setFilter('all')
          }}
        >
          <SelectTrigger size='sm' className='w-56'>
            <SelectValue placeholder='เลือกงาน' />
          </SelectTrigger>
          <SelectContent>
            {(events.data ?? []).map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Tabs value={day} onValueChange={setDay}>
          <TabsList>
            {days.map((d) => (
              <TabsTrigger key={d} value={d}>
                {dayLabel(d)}
              </TabsTrigger>
            ))}
            <TabsTrigger value={TRIAL}>ทดลอง</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className='ms-auto flex flex-wrap gap-2'>
          <Button disabled={!event} onClick={() => setScanning(true)}>
            <ScanLine /> สแกน QR
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline' disabled={!event || !!busy}>
                {busy && busy !== 'clear' ? (
                  <Loader2 className='animate-spin' />
                ) : (
                  <FileDown />
                )}
                PDF / QR
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuLabel>ใบลงทะเบียน (PDF)</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => pdf('blank')}>
                ใบเปล่า ไว้ปริ้นสำรอง ({dayShort(day)})
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => pdf('summary')}>
                ใบสรุปการเช็คอิน
                {day === TRIAL ? ' (วันทดลอง)' : ' (ทุกวัน)'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={qrZip}>
                <QrCode /> โหลด QR ทุกร้าน (zip)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {day === TRIAL && (
            <Button
              variant='outline'
              className='text-destructive'
              disabled={!event || !!busy}
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 /> ล้างข้อมูลทดลอง
            </Button>
          )}
        </div>
      </div>

      {day === TRIAL && (
        <div className='rounded-lg border border-dashed border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200'>
          วันทดลอง: เช็คอินที่นี่ไม่ปนกับวันงานจริง กด "ล้างข้อมูลทดลอง"
          เพื่อลบทิ้งได้ทุกเมื่อ
        </div>
      )}

      <div className='grid grid-cols-3 gap-2 sm:max-w-xl'>
        <Stat label='มาแล้ว' value={`${stats.came}/${stats.total}`} />
        <Stat label='ยังไม่มา' value={String(stats.total - stats.came)} />
        <Stat label='รับป้ายแล้ว' value={`${stats.signs}/${stats.total}`} />
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value='all'>ทั้งหมด {stats.total}</TabsTrigger>
            <TabsTrigger value='came'>มาแล้ว {stats.came}</TabsTrigger>
            <TabsTrigger value='missing'>
              ยังไม่มา {stats.total - stats.came}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className='relative w-full sm:w-72'>
          <Search className='absolute start-2.5 top-2.5 size-4 text-muted-foreground' />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder='ค้นหาร้าน เลขโต๊ะ เบอร์ เลขจอง'
            className='h-9 ps-8'
          />
        </div>
      </div>

      {error ? (
        <p className='text-sm text-destructive'>
          โหลดข้อมูลไม่สำเร็จ: {error.message}
          {/booking_checkins|checkin_token/.test(error.message) &&
            ' (ยังไม่ได้รัน SQL ของระบบเช็คอิน)'}
        </p>
      ) : loading ? (
        <Skeleton className='h-64 w-full' />
      ) : !rows.length ? (
        <p className='text-sm text-muted-foreground'>
          งานนี้ยังไม่มีร้านที่ยืนยันการจอง
        </p>
      ) : (
        <div className='overflow-hidden rounded-lg border'>
          <div className='hidden grid-cols-[3rem_9rem_3.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)_7rem_4rem_8rem_6.5rem] items-center gap-2 bg-red-700 px-3 py-2 text-xs font-semibold text-white lg:grid'>
            <span>ลำดับ</span>
            <span>เลขโต๊ะ</span>
            <span>โลโก้</span>
            <span>ชื่อร้าน</span>
            <span className='text-center'>โต๊ะ</span>
            <span>ชื่อผู้ลงทะเบียน</span>
            <span>เบอร์โทร</span>
            <span>เวลา</span>
            <span>รับแล้ว</span>
            <span />
          </div>
          {shown.map((r) => (
            <Row
              key={r.booking.id}
              row={r}
              day={day}
              logoUrl={logoUrl(r)}
              onOpen={() =>
                setOpen({ bookingId: r.booking.id, method: 'manual' })
              }
            />
          ))}
          {!shown.length && (
            <p className='p-4 text-sm text-muted-foreground'>
              ไม่พบร้านที่ค้นหา
            </p>
          )}
        </div>
      )}

      <Dialog open={scanning} onOpenChange={setScanning}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader className='text-start'>
            <DialogTitle className='flex items-center gap-2'>
              สแกน QR เช็คอิน
              <Badge variant={day === TRIAL ? 'outline' : 'secondary'}>
                {dayLabel(day)}
              </Badge>
            </DialogTitle>
            <DialogDescription>
              ส่อง QR ในอีเมลยืนยันการจองหรือรูป QR ของร้าน · มาแล้ว{' '}
              {stats.came}/{stats.total}
            </DialogDescription>
          </DialogHeader>
          {scanning && <QrScanner onScan={onScan} paused={!!open} />}
        </DialogContent>
      </Dialog>

      {eventId && (
        <CheckinDialog
          row={openRow}
          day={day}
          eventId={eventId}
          logoUrl={openRow ? logoUrl(openRow) : undefined}
          method={open?.method ?? 'manual'}
          onClose={() => setOpen(null)}
        />
      )}

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title='ล้างข้อมูลทดลอง?'
        desc={`ลบการเช็คอินในวันทดลองของงาน ${event?.name ?? ''} ทั้งหมด วันงานจริงไม่ถูกลบ`}
        cancelBtnText='ไม่ล้าง'
        confirmText='ล้างข้อมูลทดลอง'
        destructive
        isLoading={busy === 'clear'}
        handleConfirm={doClear}
      />
    </AdminPage>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className='rounded-lg border p-3'>
      <div className='text-xs text-muted-foreground'>{label}</div>
      <div className='text-2xl font-bold tabular-nums'>{value}</div>
    </div>
  )
}

function Row({
  row: r,
  day,
  logoUrl,
  onOpen,
}: {
  row: CheckinRow
  day: DayKey
  logoUrl?: string
  onOpen: () => void
}) {
  const c = r.checkin
  const sign = r.signDay ? (
    <span className='inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400'>
      <CheckCircle2 className='size-4' /> ป้ายร้าน
      {r.signDay !== day && (
        <span className='text-xs text-muted-foreground'>
          ({dayShort(r.signDay)})
        </span>
      )}
    </span>
  ) : (
    <span className='text-muted-foreground'>☐ ป้ายร้าน</span>
  )
  return (
    <div
      className={cn(
        'grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-sm first:border-t-0 lg:grid-cols-[3rem_9rem_3.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)_7rem_4rem_8rem_6.5rem] lg:gap-2',
        c && 'bg-emerald-50/60 dark:bg-emerald-950/30'
      )}
    >
      <span className='hidden text-muted-foreground lg:block'>{r.no}</span>
      <span className='hidden font-extrabold text-red-700 lg:block dark:text-red-400'>
        {r.codesText || '-'}
      </span>
      <ShopLogo
        url={logoUrl}
        name={r.name}
        className='row-span-2 size-12 lg:row-span-1 lg:size-10'
      />
      <div className='min-w-0'>
        <div className='truncate font-semibold'>{r.name}</div>
        <div className='text-xs font-bold text-red-700 lg:hidden dark:text-red-400'>
          {r.no}. {r.codesText || '-'}
        </div>
      </div>
      <span className='hidden text-center lg:block'>{r.codes.length}</span>
      <span className='hidden truncate lg:block'>
        {c?.registrant_name ?? ''}
      </span>
      <span className='hidden truncate tabular-nums lg:block'>
        {c?.registrant_phone ?? ''}
      </span>
      <span className='hidden tabular-nums lg:block'>
        {c ? timeOf(c.checked_in_at) : ''}
      </span>
      <span className='hidden lg:block'>{sign}</span>
      <Button
        size='sm'
        variant={c ? 'outline' : 'default'}
        className='row-span-2 lg:row-span-1'
        onClick={onOpen}
      >
        {c ? 'แก้ไข' : 'เช็คอิน'}
      </Button>
      <div className='col-start-2 flex flex-wrap gap-x-3 text-xs text-muted-foreground lg:hidden'>
        {c ? (
          <span className='font-semibold text-emerald-700 dark:text-emerald-400'>
            ✓ {timeOf(c.checked_in_at)} {c.registrant_name ?? ''}
          </span>
        ) : (
          <span>ยังไม่มา</span>
        )}
        {sign}
      </div>
    </div>
  )
}
