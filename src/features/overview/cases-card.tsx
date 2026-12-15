import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ShopLogo } from '@/features/events/components/shop-logo'
import { baht } from '@/features/events/data/constants'
import { CASES, type CaseRow } from './cases'

const VIA: Record<string, string> = {
  admin: 'แอดมินยืนยัน',
  slip2go: 'ระบบยืนยันเอง',
  free: 'ระบบ (ไม่ต้องจ่าย)',
}

/** Confirmed bookings split by how their money stands, with the shops in each case. */
export function CasesCard({
  rows,
  eventName,
  logoUrl,
}: {
  rows: CaseRow[]
  eventName: (id: string) => string
  logoUrl: (path: string | null | undefined) => string | undefined
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>การจองที่ยืนยันแล้ว แยกตามกรณี ({rows.length})</CardTitle>
        <CardDescription>
          กดที่แต่ละกรณีเพื่อดูรายชื่อร้าน · "ค้าง"
          คือยอดที่ยังไม่มีเงินเข้าระบบ
        </CardDescription>
      </CardHeader>
      <CardContent className='grid gap-2'>
        {CASES.map((c) => {
          const list = rows.filter((r) => r.case === c.id)
          const admin = list.filter(
            (r) => r.booking.confirmed_via === 'admin'
          ).length
          const left = list.reduce((s, r) => s + r.left, 0)
          return (
            <details
              key={c.id}
              className={cn(
                'group rounded-md border',
                c.warn &&
                  list.length > 0 &&
                  'border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20'
              )}
            >
              <summary className='flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 p-3'>
                <ChevronRight className='size-4 shrink-0 transition-transform group-open:rotate-90' />
                <span className='font-medium'>{c.label}</span>
                <span className='text-2xl font-bold tabular-nums'>
                  {list.length}
                </span>
                <span className='text-sm text-muted-foreground'>
                  การจอง · แอดมินยืนยัน {admin} · อัตโนมัติ{' '}
                  {list.length - admin}
                  {left > 0 && <> · ค้าง {baht(left)}</>}
                </span>
                <span className='basis-full ps-7 text-xs text-muted-foreground'>
                  {c.hint}
                </span>
              </summary>
              {list.length > 0 && (
                <ul className='divide-y border-t text-sm'>
                  {list.map((r) => (
                    <li
                      key={r.booking.id}
                      className='flex flex-wrap items-center gap-x-3 px-3 py-2'
                    >
                      <ShopLogo
                        url={logoUrl(r.booking.logo_path)}
                        name={
                          r.booking.shop_name?.trim() || r.booking.customer_name
                        }
                      />
                      <span className='font-medium'>
                        {r.booking.shop_name?.trim() || r.booking.customer_name}
                      </span>
                      <span className='text-muted-foreground'>
                        {r.tables} โต๊ะ
                      </span>
                      <Link
                        to='/admin/bookings'
                        search={{
                          status: 'confirmed',
                          event: r.booking.event_id,
                          open: r.booking.id,
                        }}
                        className='text-muted-foreground underline'
                      >
                        {r.booking.booking_no}
                      </Link>
                      <span className='text-muted-foreground'>
                        {eventName(r.booking.event_id)}
                      </span>
                      <span className='text-muted-foreground'>
                        · {VIA[r.booking.confirmed_via ?? ''] ?? 'ไม่ทราบ'} ·
                        สลิป {r.slips} ใบ
                      </span>
                      <span className='ms-auto tabular-nums'>
                        {r.left > 0 ? (
                          <>
                            ค้าง <b>{baht(r.left)}</b> จาก{' '}
                            {baht(r.booking.total_amount)}
                          </>
                        ) : (
                          baht(r.booking.total_amount)
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          )
        })}
      </CardContent>
    </Card>
  )
}
