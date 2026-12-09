import { useState } from 'react'
import { format } from 'date-fns'
import { th } from 'date-fns/locale'
import { CalendarIcon, Eye, RefreshCw, Users } from 'lucide-react'
import { type DateRange } from 'react-day-picker'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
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
import { AdminPage } from '@/features/events/components/admin-page'
import { useEvents } from '@/features/events/data/api'
import { type StatsPage, useVisitorStats } from './api'
import {
  type Preset,
  type Range,
  bkkDay,
  dayToLocalDate,
  localDateToDay,
  presetRange,
} from './range'

const ALL = 'all'
const num = (n: number) => n.toLocaleString('th-TH')

const PRESETS: { id: Exclude<Preset, 'custom'>; label: string }[] = [
  { id: 'today', label: 'วันนี้' },
  { id: '7d', label: '7 วัน' },
  { id: '30d', label: '30 วัน' },
]

const PAGE_LABEL: Record<StatsPage['page'], string> = {
  home: 'หน้าแรก (เลือกงาน)',
  book: 'หน้าจอง',
  pay: 'หน้าชำระเงิน',
}

/** 'YYYY-MM-DD' → '9 ธ.ค. 2569' */
const thaiDay = (day: string) =>
  format(dayToLocalDate(day), 'd MMM yyyy', { locale: th }).replace(
    /\d{4}$/,
    (y) => String(Number(y) + 543)
  )

export function VisitorStats() {
  const [preset, setPreset] = useState<Preset>('7d')
  const [range, setRange] = useState<Range>(() => presetRange('7d'))
  const [eventId, setEventId] = useState<string>(ALL)
  const events = useEvents()
  const stats = useVisitorStats(range, eventId === ALL ? null : eventId)

  const pickPreset = (p: Exclude<Preset, 'custom'>) => {
    setPreset(p)
    setRange(presetRange(p))
  }

  const rangeText =
    range.from === range.to
      ? thaiDay(range.from)
      : `${thaiDay(range.from)} – ${thaiDay(range.to)}`

  return (
    <AdminPage
      title='สถิติผู้เข้าชม'
      desc='จำนวนคนเปิดหน้าลูกค้า (หน้าแรก หน้าจอง หน้าชำระเงิน) ไม่นับแอดมิน · เวลาไทย'
      actions={
        <Button
          variant='outline'
          size='sm'
          onClick={() => stats.refetch()}
          disabled={stats.isFetching}
        >
          <RefreshCw className={stats.isFetching ? 'animate-spin' : ''} />
          รีเฟรช
        </Button>
      }
    >
      <div className='flex flex-wrap items-center gap-2'>
        {PRESETS.map((p) => (
          <Button
            key={p.id}
            size='sm'
            variant={preset === p.id ? 'default' : 'outline'}
            onClick={() => pickPreset(p.id)}
          >
            {p.label}
          </Button>
        ))}
        <CustomRange
          active={preset === 'custom'}
          range={range}
          label={rangeText}
          onPick={(r) => {
            setPreset('custom')
            setRange(r)
          }}
        />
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
        <span className='text-sm text-muted-foreground'>{rangeText}</span>
      </div>

      {stats.isError ? (
        <Card>
          <CardContent className='py-6 text-destructive'>
            โหลดสถิติไม่สำเร็จ: {(stats.error as Error).message}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className='grid gap-4 sm:grid-cols-2'>
            <StatCard
              icon={<Eye className='size-4 text-muted-foreground' />}
              title='ยอดเปิดหน้า'
              hint='ทุกครั้งที่เปิดหรือรีเฟรชหน้า'
              value={stats.data?.views}
            />
            <StatCard
              icon={<Users className='size-4 text-muted-foreground' />}
              title='คนไม่ซ้ำ'
              hint='นับเครื่อง/เบราว์เซอร์ละ 1 คนในช่วงที่เลือก'
              value={stats.data?.visitors}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>
                {stats.data?.bucket === 'hour' ? 'รายชั่วโมง' : 'รายวัน'}
              </CardTitle>
              <CardDescription>
                คนไม่ซ้ำในแต่ละแท่งนับเฉพาะในช่วงเวลานั้น
                ผลรวมของทุกแท่งจึงมากกว่ายอดคนไม่ซ้ำด้านบนได้
              </CardDescription>
            </CardHeader>
            <CardContent className='h-80 ps-2'>
              {stats.data ? (
                <ResponsiveContainer width='100%' height='100%'>
                  <BarChart
                    data={stats.data.series.map((p) => ({
                      ...p,
                      label:
                        stats.data.bucket === 'hour'
                          ? p.at.slice(11, 13) === '00'
                            ? `${thaiDay(p.at.slice(0, 10)).replace(/ \d{4}$/, '')} 00:00`
                            : `${p.at.slice(11, 16)}`
                          : thaiDay(p.at.slice(0, 10)).replace(/ \d{4}$/, ''),
                    }))}
                  >
                    <CartesianGrid vertical={false} strokeOpacity={0.3} />
                    <XAxis
                      dataKey='label'
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={12}
                    />
                    <YAxis
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                      width={36}
                    />
                    <Tooltip
                      cursor={{ fillOpacity: 0.1 }}
                      contentStyle={{
                        background: 'var(--popover)',
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        color: 'var(--popover-foreground)',
                      }}
                    />
                    <Legend />
                    <Bar
                      dataKey='views'
                      name='ยอดเปิดหน้า'
                      fill='var(--chart-1)'
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey='visitors'
                      name='คนไม่ซ้ำ'
                      fill='var(--chart-2)'
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className='h-full w-full' />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>แยกตามหน้าและงาน</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>หน้า</TableHead>
                    <TableHead>งาน</TableHead>
                    <TableHead className='text-end'>ยอดเปิดหน้า</TableHead>
                    <TableHead className='text-end'>คนไม่ซ้ำ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!stats.data ? (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Skeleton className='h-6 w-full' />
                      </TableCell>
                    </TableRow>
                  ) : stats.data.by_page.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className='text-center text-muted-foreground'
                      >
                        ยังไม่มีคนเข้าในช่วงนี้
                      </TableCell>
                    </TableRow>
                  ) : (
                    stats.data.by_page.map((r) => (
                      <TableRow key={`${r.page}:${r.event_id ?? ''}`}>
                        <TableCell>{PAGE_LABEL[r.page]}</TableCell>
                        <TableCell className='text-muted-foreground'>
                          {r.event_name ?? '-'}
                        </TableCell>
                        <TableCell className='text-end tabular-nums'>
                          {num(r.views)}
                        </TableCell>
                        <TableCell className='text-end tabular-nums'>
                          {num(r.visitors)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </AdminPage>
  )
}

function StatCard({
  icon,
  title,
  hint,
  value,
}: {
  icon: React.ReactNode
  title: string
  hint: string
  value: number | undefined
}) {
  return (
    <Card>
      <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
        <CardTitle className='text-sm font-medium'>{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {value == null ? (
          <Skeleton className='h-8 w-24' />
        ) : (
          <div className='text-2xl font-bold tabular-nums'>{num(value)}</div>
        )}
        <p className='text-xs text-muted-foreground'>{hint}</p>
      </CardContent>
    </Card>
  )
}

function CustomRange({
  active,
  range,
  label,
  onPick,
}: {
  active: boolean
  range: Range
  label: string
  onPick: (r: Range) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange | undefined>()
  const today = dayToLocalDate(bkkDay(new Date()))

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o)
          setDraft({
            from: dayToLocalDate(range.from),
            to: dayToLocalDate(range.to),
          })
      }}
    >
      <PopoverTrigger asChild>
        <Button size='sm' variant={active ? 'default' : 'outline'}>
          <CalendarIcon />
          {active ? label : 'เลือกช่วงเอง'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-auto p-0' align='start'>
        <Calendar
          mode='range'
          numberOfMonths={2}
          selected={draft}
          onSelect={setDraft}
          defaultMonth={draft?.from}
          disabled={(d: Date) => d > today}
        />
        <div className='flex justify-end gap-2 border-t p-3'>
          <Button size='sm' variant='ghost' onClick={() => setOpen(false)}>
            ยกเลิก
          </Button>
          <Button
            size='sm'
            disabled={!draft?.from}
            onClick={() => {
              if (!draft?.from) return
              const from = localDateToDay(draft.from)
              const to = localDateToDay(draft.to ?? draft.from)
              onPick({ from, to })
              setOpen(false)
            }}
          >
            ใช้ช่วงนี้
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
