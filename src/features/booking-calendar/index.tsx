import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Link } from '@tanstack/react-router'
import { th } from 'date-fns/locale'
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Store,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPage } from '@/features/events/components/admin-page'
import { ShopLogo } from '@/features/events/components/shop-logo'
import { useEvents, useLogoUrls } from '@/features/events/data/api'
import { countsText, sumChanges } from '@/features/table-changes/changes'
import { bkkDay, dayToLocalDate } from '@/features/visitor-stats/range'
import {
  type CalendarBooking,
  type CalendarChange,
  useCalendarBookings,
  useCalendarChanges,
  useCalendarVisitors,
} from './api'
import { byDay, monthGrid, monthOf, shiftMonth } from './month'

const ALL = 'all'
const WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']
const MAX_IN_CELL = 3
const num = (n: number) => n.toLocaleString('th-TH')
/** 'HH:mm' in Thai time */
const bkkTime = (iso: string) =>
  new Date(new Date(iso).getTime() + 7 * 3600 * 1000)
    .toISOString()
    .slice(11, 16)
const shopOf = (b: Pick<CalendarBooking, 'shop_name' | 'customer_name'>) =>
  b.shop_name?.trim() || b.customer_name
const tablesOf = (b: { booking_tables: { count: number }[] }) =>
  b.booking_tables[0]?.count ?? 0

/** 'YYYY-MM' → 'ธันวาคม 2569' */
const thaiMonth = (month: string) =>
  format(dayToLocalDate(`${month}-01`), 'LLLL yyyy', { locale: th }).replace(
    /\d{4}$/,
    (y) => String(Number(y) + 543)
  )

/** 'YYYY-MM-DD' → 'จันทร์ 14 ธันวาคม 2569' */
const thaiLongDay = (day: string) =>
  format(dayToLocalDate(day), 'EEEE d MMMM yyyy', { locale: th }).replace(
    /\d{4}$/,
    (y) => String(Number(y) + 543)
  )

export function BookingCalendar() {
  const today = bkkDay(new Date())
  const [month, setMonth] = useState(monthOf(today))
  const [eventId, setEventId] = useState<string>(ALL)
  const [picked, setPicked] = useState<string | null>(today)
  const events = useEvents()
  const ev = eventId === ALL ? null : eventId
  const bookings = useCalendarBookings(month, ev)
  const visitors = useCalendarVisitors(month, ev)
  const changes = useCalendarChanges(month, ev)
  const { data: logoUrls } = useLogoUrls(
    [
      ...(bookings.data ?? []).map((b) => b.logo_path),
      ...(changes.data ?? []).map((c) => c.booking?.logo_path),
    ].filter((p): p is string => !!p)
  )
  const logoOf = (p: string | null | undefined) =>
    p ? logoUrls?.get(p) : undefined

  const days = useMemo(
    () => byDay(bookings.data ?? [], (b) => b.created_at),
    [bookings.data]
  )
  const changeDays = useMemo(
    () => byDay(changes.data ?? [], (c) => c.changed_at),
    [changes.data]
  )
  const monthChanges = sumChanges(changes.data ?? [])
  const monthChangeShops = new Set(
    (changes.data ?? []).map((c) => c.booking_id)
  ).size
  const weeks = useMemo(() => monthGrid(month), [month])
  const monthShops = bookings.data?.length ?? 0
  const monthVisitors = [...(visitors.data?.values() ?? [])].reduce(
    (s, v) => s + v.visitors,
    0
  )
  const pickedList = [...(picked ? (days.get(picked) ?? []) : [])].sort(
    (a, b) => a.created_at.localeCompare(b.created_at)
  )
  const pickedVisit = picked ? visitors.data?.get(picked) : undefined
  const pickedChanges: CalendarChange[] = picked
    ? (changeDays.get(picked) ?? [])
    : []
  const loading = bookings.isLoading || visitors.isLoading

  const go = (by: number) => {
    setMonth((m) => shiftMonth(m, by))
    setPicked(null)
  }

  return (
    <AdminPage
      title='ปฏิทินการจอง'
      desc='ร้านที่ยืนยันแล้ว วางตามวันที่กดจอง จำนวนผู้เข้าชมหน้าลูกค้า และร้านที่แอดมินเปลี่ยนโต๊ะในวันนั้น · เวลาไทย'
    >
      <div className='flex flex-wrap items-center gap-2'>
        <Button
          size='icon'
          variant='outline'
          onClick={() => go(-1)}
          aria-label='เดือนก่อน'
        >
          <ChevronLeft />
        </Button>
        <div className='min-w-36 text-center text-lg font-semibold'>
          {thaiMonth(month)}
        </div>
        <Button
          size='icon'
          variant='outline'
          onClick={() => go(1)}
          aria-label='เดือนถัดไป'
        >
          <ChevronRight />
        </Button>
        <Button
          size='sm'
          variant='ghost'
          onClick={() => {
            setMonth(monthOf(today))
            setPicked(today)
          }}
        >
          วันนี้
        </Button>
        <Select value={eventId} onValueChange={setEventId}>
          <SelectTrigger size='sm' className='w-56'>
            <SelectValue placeholder='ทุกงาน' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>ทุกงาน</SelectItem>
            {(events.data ?? []).map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className='ms-auto flex gap-4 text-sm text-muted-foreground'>
          <span className='flex items-center gap-1'>
            <Store className='size-4' /> เดือนนี้ {num(monthShops)} ร้าน
          </span>
          <span className='flex items-center gap-1'>
            <Eye className='size-4' /> ผู้เข้าชมรวมรายวัน {num(monthVisitors)}{' '}
            คน
          </span>
          {monthChangeShops > 0 && (
            <span className='flex items-center gap-1'>
              <ArrowLeftRight className='size-4' /> เปลี่ยนโต๊ะ{' '}
              {num(monthChangeShops)} ร้าน ({countsText(monthChanges)})
            </span>
          )}
        </div>
      </div>

      {(bookings.error || visitors.error || changes.error) && (
        <p className='text-destructive'>
          {(bookings.error ?? visitors.error ?? changes.error)?.message}
        </p>
      )}

      <div className='overflow-x-auto'>
        <div className='grid min-w-[44rem] grid-cols-7 overflow-hidden rounded-md border'>
          {WEEKDAYS.map((w) => (
            <div
              key={w}
              className='border-b bg-muted/50 py-1.5 text-center text-xs font-medium text-muted-foreground'
            >
              {w}
            </div>
          ))}
          {weeks.flat().map((day, i) => {
            if (!day)
              return (
                <div
                  key={`x${i}`}
                  className='min-h-28 border-e border-b bg-muted/20'
                />
              )
            const list = days.get(day) ?? []
            const dayChanges = changeDays.get(day) ?? []
            const v = visitors.data?.get(day)
            return (
              <button
                key={day}
                type='button'
                onClick={() => setPicked(day)}
                className={cn(
                  'flex min-h-28 flex-col gap-1 border-e border-b p-1.5 text-start transition-colors hover:bg-accent/50',
                  picked === day && 'bg-accent ring-2 ring-primary ring-inset'
                )}
              >
                <div className='flex items-center justify-between gap-1'>
                  <span
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full text-xs font-medium',
                      day === today && 'bg-primary text-primary-foreground'
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  {loading ? (
                    <Skeleton className='h-4 w-10' />
                  ) : (
                    v &&
                    v.visitors > 0 && (
                      <span
                        className='flex items-center gap-0.5 text-[11px] text-muted-foreground tabular-nums'
                        title={`ผู้เข้าชม ${v.visitors} คน · ${v.views} ครั้ง`}
                      >
                        <Eye className='size-3' />
                        {num(v.visitors)}
                      </span>
                    )
                  )}
                </div>
                {list.slice(0, MAX_IN_CELL).map((b) => (
                  <span
                    key={b.id}
                    className='flex min-w-0 items-center gap-1 rounded bg-sky-100 px-0.5 py-px text-[11px] text-sky-900 dark:bg-sky-900/40 dark:text-sky-100'
                  >
                    <ShopLogo
                      url={logoOf(b.logo_path)}
                      name={shopOf(b)}
                      className='size-4 text-[8px]'
                    />
                    <span className='truncate'>{shopOf(b)}</span>
                  </span>
                ))}
                {list.length > MAX_IN_CELL && (
                  <span className='text-[11px] text-muted-foreground'>
                    +{list.length - MAX_IN_CELL} ร้าน
                  </span>
                )}
                {dayChanges.length > 0 && (
                  <span
                    className='mt-auto flex items-center gap-1 truncate rounded bg-amber-100 px-1 text-[11px] text-amber-900 dark:bg-amber-900/40 dark:text-amber-100'
                    title={countsText(sumChanges(dayChanges))}
                  >
                    <ArrowLeftRight className='size-3 shrink-0' />
                    เปลี่ยนโต๊ะ{' '}
                    {new Set(dayChanges.map((c) => c.booking_id)).size} ร้าน
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {picked && (
        <Card>
          <CardHeader>
            <CardTitle>{thaiLongDay(picked)}</CardTitle>
            <CardDescription>
              ร้านที่จอง (ยืนยันแล้ว) {pickedList.length} ร้าน · ผู้เข้าชม{' '}
              {num(pickedVisit?.visitors ?? 0)} คน (
              {num(pickedVisit?.views ?? 0)} ครั้ง)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {pickedList.length === 0 ? (
              <p className='text-sm text-muted-foreground'>
                ไม่มีร้านที่จองในวันนี้
              </p>
            ) : (
              <ul className='divide-y text-sm'>
                {pickedList.map((b) => (
                  <li
                    key={b.id}
                    className='flex flex-wrap items-center gap-x-3 py-2'
                  >
                    <span className='w-12 text-muted-foreground tabular-nums'>
                      {bkkTime(b.created_at)}
                    </span>
                    <ShopLogo url={logoOf(b.logo_path)} name={shopOf(b)} />
                    <span className='font-medium'>{shopOf(b)}</span>
                    <span className='text-muted-foreground'>
                      {tablesOf(b)} โต๊ะ
                    </span>
                    <BookingLink id={b.id} no={b.booking_no} />
                    {eventId === ALL && b.event && (
                      <span className='text-muted-foreground'>
                        · {b.event.name}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {pickedChanges.length > 0 && (
              <div className='mt-4 grid gap-2'>
                <h4 className='flex items-center gap-1.5 text-sm font-semibold'>
                  <ArrowLeftRight className='size-4' /> เปลี่ยนโต๊ะในวันนี้{' '}
                  {new Set(pickedChanges.map((c) => c.booking_id)).size} ร้าน ·{' '}
                  {countsText(sumChanges(pickedChanges))} โต๊ะ
                </h4>
                <ul className='divide-y rounded-md border text-sm'>
                  {pickedChanges.map((c) => (
                    <li
                      key={c.id}
                      className='flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2'
                    >
                      <span className='w-12 text-muted-foreground tabular-nums'>
                        {bkkTime(c.changed_at)}
                      </span>
                      {c.booking && (
                        <>
                          <ShopLogo
                            url={logoOf(c.booking.logo_path)}
                            name={shopOf(c.booking)}
                          />
                          <span className='font-medium'>
                            {shopOf(c.booking)}
                          </span>
                          <BookingLink
                            id={c.booking.id}
                            no={c.booking.booking_no}
                          />
                          {eventId === ALL && c.booking.event && (
                            <span className='text-muted-foreground'>
                              · {c.booking.event.name}
                            </span>
                          )}
                        </>
                      )}
                      <b>{countsText(c)}</b>
                      <span className='basis-full ps-[6.75rem] text-xs text-muted-foreground'>
                        {c.old_codes.join(', ') || '-'} →{' '}
                        {c.new_codes.join(', ') || '-'}
                        {c.booking && <> · ตอนนี้ {tablesOf(c.booking)} โต๊ะ</>}
                        {c.changed_by_email && <> · โดย {c.changed_by_email}</>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </AdminPage>
  )
}

function BookingLink({ id, no }: { id: string; no: string }) {
  return (
    <Link
      to='/admin/bookings'
      search={{ status: 'all', open: id }}
      className='text-muted-foreground underline'
    >
      {no}
    </Link>
  )
}
