import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { th } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Eye, Store } from 'lucide-react'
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
import { useEvents } from '@/features/events/data/api'
import { bkkDay, dayToLocalDate } from '@/features/visitor-stats/range'
import {
  type CalendarBooking,
  useCalendarBookings,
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
const shopOf = (b: CalendarBooking) => b.shop_name?.trim() || b.customer_name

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

  const days = useMemo(
    () => byDay(bookings.data ?? [], (b) => b.created_at),
    [bookings.data]
  )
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
  const loading = bookings.isLoading || visitors.isLoading

  const go = (by: number) => {
    setMonth((m) => shiftMonth(m, by))
    setPicked(null)
  }

  return (
    <AdminPage
      title='ปฏิทินการจอง'
      desc='ร้านที่ยืนยันแล้ว วางตามวันที่กดจอง และจำนวนผู้เข้าชมหน้าลูกค้าในวันนั้น · เวลาไทย'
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
        </div>
      </div>

      {(bookings.error || visitors.error) && (
        <p className='text-destructive'>
          {(bookings.error ?? visitors.error)?.message}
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
                    className='truncate rounded bg-sky-100 px-1 text-[11px] text-sky-900 dark:bg-sky-900/40 dark:text-sky-100'
                  >
                    {shopOf(b)}
                  </span>
                ))}
                {list.length > MAX_IN_CELL && (
                  <span className='text-[11px] text-muted-foreground'>
                    +{list.length - MAX_IN_CELL} ร้าน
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
                    <span className='font-medium'>{shopOf(b)}</span>
                    <span className='text-muted-foreground'>
                      {b.booking_no}
                    </span>
                    {eventId === ALL && b.event && (
                      <span className='text-muted-foreground'>
                        · {b.event.name}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </AdminPage>
  )
}
