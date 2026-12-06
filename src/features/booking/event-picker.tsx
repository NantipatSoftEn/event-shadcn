import { format } from 'date-fns'
import { Link, Navigate } from '@tanstack/react-router'
import { th } from 'date-fns/locale'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPage } from '@/features/events/components/admin-page'
import { useOpenEvents } from './api'
import { BookingHeader } from './components/booking-header'

/**
 * / and /book: customers see the plan of the only open event, or a list.
 * /admin/book: staff pick the event to book tables in.
 */
export function EventPicker({ staff }: { staff?: boolean }) {
  const { data: events, isLoading } = useOpenEvents()
  if (isLoading) return <Skeleton className='m-8 h-40' />
  const open = events?.filter((e) => e.status === 'open') ?? []
  if (open.length === 1)
    return staff ? (
      <Navigate
        to='/admin/book/$slug'
        params={{ slug: open[0].slug }}
        replace
      />
    ) : (
      <Navigate to='/book/$slug' params={{ slug: open[0].slug }} replace />
    )
  const list = (
    <div className='grid gap-4'>
      {events?.length === 0 && (
        <p className='text-muted-foreground'>ตอนนี้ยังไม่มีงานที่เปิดจอง</p>
      )}
      {events?.map((e) => {
        const body = (
          <>
            <div className='text-xl font-bold'>{e.name}</div>
            <div className='text-sm text-muted-foreground'>
              {e.starts_at &&
                format(new Date(e.starts_at), 'd MMMM yyyy', { locale: th })}
              {e.venue && ` · ${e.venue}`}
              {e.status !== 'open' && ' · ปิดจองแล้ว'}
            </div>
          </>
        )
        const cls = 'rounded-xl border p-5 transition hover:bg-muted/50'
        return staff ? (
          <Link
            key={e.id}
            to='/admin/book/$slug'
            params={{ slug: e.slug }}
            className={cls}
          >
            {body}
          </Link>
        ) : (
          <Link
            key={e.id}
            to='/book/$slug'
            params={{ slug: e.slug }}
            className={cls}
          >
            {body}
          </Link>
        )
      })}
    </div>
  )
  if (staff)
    return (
      <AdminPage title='จองโต๊ะ' desc='เลือกงานที่จะจองโต๊ะให้ลูกค้า'>
        <div className='max-w-2xl'>{list}</div>
      </AdminPage>
    )
  return (
    <div className='min-h-svh bg-background'>
      <BookingHeader />
      <main className='mx-auto grid max-w-2xl gap-4 px-4 py-12'>
        <h1 className='text-3xl font-extrabold'>เลือกงานเพื่อดูผังโต๊ะ</h1>
        {list}
      </main>
    </div>
  )
}
