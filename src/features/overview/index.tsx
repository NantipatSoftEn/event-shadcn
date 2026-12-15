import { Link } from '@tanstack/react-router'
import {
  ClipboardCheck,
  Gift,
  LayoutGrid,
  Plus,
  Store,
  Tag,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPage } from '@/features/events/components/admin-page'
import { StatusBadge } from '@/features/events/components/status-badge'
import {
  type EventStats,
  useBookingsRealtime,
  useDashboardStats,
  useLogoUrls,
} from '@/features/events/data/api'
import { baht, eventStatusLabel } from '@/features/events/data/constants'
import { SlipZipButton } from '@/features/slip-zip/slip-zip-button'
import { countsText, sumChanges } from '@/features/table-changes/changes'
import { TableChangesCard } from '@/features/table-changes/changes-card'
import { CasesCard } from './cases-card'
import { addMoney } from './money'
import { MoneyDetails } from './money-details'

export function Overview() {
  const { data: stats = [], isLoading, error } = useDashboardStats()
  useBookingsRealtime()

  const sum = (
    k: 'total' | 'available' | 'held' | 'booked' | 'revenue' | 'awaitingReview'
  ) => stats.reduce((s, x) => s + x[k], 0)

  const money = addMoney(stats.map((s) => s.money))
  const allBookings = new Map(
    stats.flatMap((s) => s.bookings).map((b) => [b.id, b] as const)
  )
  const { data: logoUrls } = useLogoUrls(
    [...allBookings.values()]
      .map((b) => b.logo_path)
      .filter((p): p is string => !!p)
  )
  const logoUrl = (p: string | null | undefined) =>
    p ? logoUrls?.get(p) : undefined
  const eventName = (id: string) =>
    stats.length > 1
      ? (stats.find((s) => s.event.id === id)?.event.name ?? '')
      : ''

  return (
    <AdminPage
      title='ภาพรวม'
      desc='สถานะโต๊ะและการจองของทุกงานที่ยังไม่เก็บถาวร'
      actions={
        <Button asChild>
          <Link to='/admin/events'>
            <Plus /> จัดการงาน
          </Link>
        </Button>
      }
    >
      {error && <p className='text-destructive'>{error.message}</p>}
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <Kpi
          title='รอตรวจสลิป'
          value={sum('awaitingReview')}
          icon={<ClipboardCheck className='size-4 text-muted-foreground' />}
          link={
            <Link
              to='/admin/bookings'
              search={{ status: 'awaiting_review' }}
              className='text-xs underline'
            >
              ไปตรวจ
            </Link>
          }
          loading={isLoading}
        />
        <Kpi
          title='โต๊ะว่าง'
          value={sum('available')}
          sub={`จาก ${sum('total')} โต๊ะ`}
          icon={<LayoutGrid className='size-4 text-muted-foreground' />}
          loading={isLoading}
        />
        <Kpi
          title='จองแล้ว / ล็อกรอชำระ'
          value={`${sum('booked')} / ${sum('held')}`}
          loading={isLoading}
        />
        <Kpi
          title='ยอดที่ยืนยันแล้ว'
          value={baht(sum('revenue'))}
          icon={<Wallet className='size-4 text-muted-foreground' />}
          loading={isLoading}
        />
        <Kpi
          title='จำนวนร้าน'
          value={`${money.shopsConfirmed} ร้าน`}
          sub={`ยืนยันแล้ว · ยังว่างอีก ${sum('available')} โต๊ะ`}
          icon={<Store className='size-4 text-muted-foreground' />}
          loading={isLoading}
        />
        <Kpi
          title='โต๊ะฟรี'
          value={`${money.free.tables} โต๊ะ`}
          sub={`${money.free.shops} ร้าน · มูลค่า ${baht(money.free.value)}`}
          icon={<Gift className='size-4 text-muted-foreground' />}
          loading={isLoading}
        />
        <Kpi
          title='โต๊ะที่ให้เพิ่ม (ส่วนลด)'
          value={`${money.discounted.tables} โต๊ะ`}
          sub={`${money.discounted.shops} ร้าน · ส่วนลด ${baht(money.discounted.value)}`}
          icon={<Tag className='size-4 text-muted-foreground' />}
          loading={isLoading}
        />
        <Kpi
          title='สลิป'
          value={`${money.slipsTotal} สลิป`}
          sub={
            <span className='grid'>
              <span>
                ยืนยันแล้ว {money.slipsAdmin + money.slipsAuto} (แอดมิน{' '}
                {money.slipsAdmin} · อัตโนมัติ {money.slipsAuto})
              </span>
              <span>
                ไม่ผ่าน {money.slipsRejected} · รอตรวจ {money.slipsPending}
              </span>
            </span>
          }
          icon={<ClipboardCheck className='size-4 text-muted-foreground' />}
          loading={isLoading}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>รายได้และเงินรับ (ทุกงาน)</CardTitle>
          <CardDescription>
            รายได้คิดจากการจองที่ยืนยันแล้ว ส่วนลดหักจากค่าโต๊ะก่อน ·
            เงินรับคิดจากรายการรับเงินจริง
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className='h-16 w-full' />
          ) : (
            <MoneyDetails m={money} />
          )}
        </CardContent>
      </Card>

      {!isLoading && (
        <CasesCard
          rows={stats.flatMap((s) => s.cases)}
          eventName={eventName}
          logoUrl={logoUrl}
        />
      )}

      {!isLoading && (
        <TableChangesCard
          changes={stats.flatMap((s) => s.changes)}
          bookings={allBookings}
          tableCount={stats[0]?.tableCount ?? new Map()}
          logoUrl={logoUrl}
          eventName={eventName}
        />
      )}

      <div className='grid gap-4 lg:grid-cols-2'>
        {stats.map((s) => {
          const pct = s.total ? Math.round((s.booked / s.total) * 100) : 0
          return (
            <Card key={s.event.id}>
              <CardHeader className='flex flex-row items-start justify-between'>
                <div>
                  <CardTitle>
                    <Link
                      to='/admin/events/$eventId'
                      params={{ eventId: s.event.id }}
                      className='hover:underline'
                    >
                      {s.event.name}
                    </Link>
                  </CardTitle>
                  <CardDescription>
                    ขายแล้ว {pct}% · ยืนยันแล้ว {baht(s.revenue)}
                  </CardDescription>
                </div>
                <StatusBadge
                  status={s.event.status}
                  label={eventStatusLabel[s.event.status]}
                />
              </CardHeader>
              <CardContent className='grid gap-3'>
                <div className='flex h-3 overflow-hidden rounded-full bg-muted'>
                  <div
                    className='bg-sky-500'
                    style={{
                      width: `${(s.booked / Math.max(1, s.total)) * 100}%`,
                    }}
                  />
                  <div
                    className='bg-amber-400'
                    style={{
                      width: `${(s.held / Math.max(1, s.total)) * 100}%`,
                    }}
                  />
                  <div
                    className='bg-zinc-400'
                    style={{
                      width: `${(s.blocked / Math.max(1, s.total)) * 100}%`,
                    }}
                  />
                </div>
                <div className='flex flex-wrap gap-x-4 gap-y-1 text-sm'>
                  <Legend color='bg-sky-500' label='จองแล้ว' n={s.booked} />
                  <Legend color='bg-amber-400' label='ล็อกรอชำระ' n={s.held} />
                  <Legend color='bg-zinc-400' label='ปิดไม่ขาย' n={s.blocked} />
                  <Legend color='bg-muted' label='ว่าง' n={s.available} />
                </div>
                <MoneyDetails m={s.money} compact />
                <EventChanges s={s} />
                <div className='flex flex-wrap gap-2'>
                  {s.awaitingReview > 0 && (
                    <Button asChild size='sm'>
                      <Link
                        to='/admin/bookings'
                        search={{
                          status: 'awaiting_review',
                          event: s.event.id,
                        }}
                      >
                        ตรวจสลิป {s.awaitingReview} รายการ
                      </Link>
                    </Button>
                  )}
                  <Button asChild size='sm' variant='outline'>
                    <Link
                      to='/admin/events/$eventId/layout'
                      params={{ eventId: s.event.id }}
                    >
                      แก้ผัง
                    </Link>
                  </Button>
                  <SlipZipButton event={s.event} />
                </div>
              </CardContent>
            </Card>
          )
        })}
        {!isLoading && stats.length === 0 && (
          <p className='text-muted-foreground'>ยังไม่มีงาน</p>
        )}
      </div>
    </AdminPage>
  )
}

/** One line on an event card: table changes in this event (cancelled bookings left out). */
function EventChanges({ s }: { s: EventStats }) {
  const byId = new Map(s.bookings.map((b) => [b.id, b]))
  const live = s.changes.filter((c) => {
    const st = byId.get(c.booking_id)?.status
    return st && st !== 'cancelled' && st !== 'expired'
  })
  if (!live.length) return null
  const sum = sumChanges(live)
  const shops = new Set(live.map((c) => c.booking_id)).size
  return (
    <p className='text-sm text-muted-foreground'>
      เปลี่ยนโต๊ะ {shops} ร้าน ·{' '}
      <b className='text-foreground'>{countsText(sum)}</b> โต๊ะ
    </p>
  )
}

function Kpi({
  title,
  value,
  sub,
  icon,
  link,
  loading,
}: {
  title: string
  value: React.ReactNode
  sub?: React.ReactNode
  icon?: React.ReactNode
  link?: React.ReactNode
  loading?: boolean
}) {
  return (
    <Card className='gap-2'>
      <CardHeader className='flex flex-row items-center justify-between pb-0'>
        <CardTitle className='text-sm font-medium'>{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className='h-8 w-20' />
        ) : (
          <div className='text-2xl font-bold tabular-nums'>{value}</div>
        )}
        <div className='flex items-center justify-between text-xs text-muted-foreground'>
          <span>{sub}</span>
          {link}
        </div>
      </CardContent>
    </Card>
  )
}

function Legend({
  color,
  label,
  n,
}: {
  color: string
  label: string
  n: number
}) {
  return (
    <span className='flex items-center gap-1.5'>
      <span className={`size-2.5 rounded-sm ${color}`} />
      {label} <b className='tabular-nums'>{n}</b>
    </span>
  )
}
