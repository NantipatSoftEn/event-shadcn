import { Link } from '@tanstack/react-router'
import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ShopLogo } from '@/features/events/components/shop-logo'
import type { CaseBooking } from '@/features/overview/cases'
import {
  changesByBooking,
  countsText,
  sumChanges,
  type TableChange,
} from './changes'

/** bookings whose table changes no longer count */
const GONE = new Set(['cancelled', 'expired'])

const shopName = (b: { shop_name: string | null; customer_name: string }) =>
  b.shop_name?.trim() || b.customer_name

/** Overview: how many tables were moved, added or removed, and by which shops. */
export function TableChangesCard({
  changes,
  bookings,
  tableCount,
  logoUrl,
  eventName,
}: {
  changes: TableChange[]
  bookings: ReadonlyMap<string, CaseBooking>
  tableCount: ReadonlyMap<string, number>
  logoUrl: (path: string | null | undefined) => string | undefined
  eventName: (id: string) => string
}) {
  const live = changes.filter((c) => {
    const b = bookings.get(c.booking_id)
    return b && !GONE.has(b.status)
  })
  const total = sumChanges(live)
  const shops = [...changesByBooking(live)]
    .map(([id, list]) => ({
      booking: bookings.get(id)!,
      list,
      sum: sumChanges(list),
      last: list[list.length - 1],
    }))
    // latest change first
    .sort((a, b) => b.last.changed_at.localeCompare(a.last.changed_at))

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <ArrowLeftRight className='size-4' /> เปลี่ยนโต๊ะ
        </CardTitle>
        <CardDescription>
          นับจากทุกครั้งที่แอดมินกด "เปลี่ยนโต๊ะ" ตั้งแต่เริ่มเก็บประวัติ (15
          ธ.ค. 2569) · ไม่นับการจองที่ยกเลิกแล้ว · ย้าย =
          คืนโต๊ะเดิมแล้วได้โต๊ะใหม่แทน
        </CardDescription>
      </CardHeader>
      <CardContent className='grid gap-3'>
        <div className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
          <Stat label='ร้านที่เปลี่ยนโต๊ะ' value={shops.length} unit='ร้าน' />
          <Stat label='ย้ายโต๊ะ' value={total.moved} unit='โต๊ะ' />
          <Stat label='เพิ่มโต๊ะ' value={total.added} unit='โต๊ะ' plus />
          <Stat label='ลดโต๊ะ' value={total.removed} unit='โต๊ะ' minus />
        </div>
        {shops.length === 0 ? (
          <p className='text-sm text-muted-foreground'>
            ยังไม่มีการเปลี่ยนโต๊ะ
          </p>
        ) : (
          <details className='group rounded-md border'>
            <summary className='flex cursor-pointer list-none items-center gap-2 p-3 text-sm font-medium'>
              <ChevronRight className='size-4 shrink-0 transition-transform group-open:rotate-90' />
              ดูรายชื่อร้าน ({shops.length}) · เปลี่ยนทั้งหมด {total.times}{' '}
              ครั้ง
            </summary>
            <ul className='divide-y border-t text-sm'>
              {shops.map(({ booking: b, sum, last }) => (
                <li
                  key={b.id}
                  className='flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2'
                >
                  <ShopLogo url={logoUrl(b.logo_path)} name={shopName(b)} />
                  <span className='font-medium'>{shopName(b)}</span>
                  <Link
                    to='/admin/bookings'
                    search={{ status: 'all', event: b.event_id, open: b.id }}
                    className='text-muted-foreground underline'
                  >
                    {b.booking_no}
                  </Link>
                  <span className='text-muted-foreground'>
                    {eventName(b.event_id)}
                  </span>
                  <span className='text-muted-foreground'>
                    · ตอนนี้ {tableCount.get(b.id) ?? 0} โต๊ะ
                  </span>
                  <span className='ms-auto text-end'>
                    <b>{countsText(sum)}</b>
                    <span className='text-muted-foreground'>
                      {' '}
                      · {sum.times} ครั้ง
                    </span>
                  </span>
                  <span className='basis-full ps-11 text-xs text-muted-foreground'>
                    ล่าสุด {last.old_codes.join(', ') || '-'} →{' '}
                    {last.new_codes.join(', ') || '-'}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  )
}

function Stat({
  label,
  value,
  unit,
  plus,
  minus,
}: {
  label: string
  value: number
  unit: string
  plus?: boolean
  minus?: boolean
}) {
  return (
    <div className='rounded-md border p-3'>
      <div className='text-xs text-muted-foreground'>{label}</div>
      <div className='text-2xl font-bold tabular-nums'>
        {plus && value > 0 && '+'}
        {minus && value > 0 && '-'}
        {value}{' '}
        <span className='text-sm font-normal text-muted-foreground'>
          {unit}
        </span>
      </div>
    </div>
  )
}
