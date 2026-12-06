import { format } from 'date-fns'
import { Link, Navigate } from '@tanstack/react-router'
import { th } from 'date-fns/locale'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPage } from '@/features/events/components/admin-page'
import { useOpenEvents } from './api'
import { BookingHeader } from './components/booking-header'

type PickerMode = 'book' | 'view' | 'staff'

const TITLE: Record<PickerMode, string> = {
  book: 'เลือกงานที่จะจองโต๊ะ',
  view: 'เลือกงานเพื่อดูผังร้านค้า',
  staff: 'เลือกงานที่จะจองโต๊ะให้ลูกค้า',
}

/** Link (or redirect) to one event in the page this picker leads to. */
function EventLink({
  mode,
  slug,
  className,
  children,
}: {
  mode: PickerMode
  slug: string
  className?: string
  children: React.ReactNode
}) {
  const params = { slug }
  if (mode === 'staff')
    return (
      <Link to='/admin/book/$slug' params={params} className={className}>
        {children}
      </Link>
    )
  if (mode === 'view')
    return (
      <Link to='/map/$slug' params={params} className={className}>
        {children}
      </Link>
    )
  return (
    <Link to='/book/$slug' params={params} className={className}>
      {children}
    </Link>
  )
}

/**
 * / and /book: customers book in the only open event, or pick one.
 * /map: the shop map. /admin/book: staff book for a customer.
 */
export function EventPicker({ mode = 'book' }: { mode?: PickerMode }) {
  const { data: events, isLoading } = useOpenEvents()
  if (isLoading) return <Skeleton className='m-8 h-40' />
  const open = events?.filter((e) => e.status === 'open') ?? []
  if (open.length === 1) {
    const params = { slug: open[0].slug }
    if (mode === 'staff')
      return <Navigate to='/admin/book/$slug' params={params} replace />
    if (mode === 'view')
      return <Navigate to='/map/$slug' params={params} replace />
    return <Navigate to='/book/$slug' params={params} replace />
  }
  const list = (
    <div className='grid gap-4'>
      {events?.length === 0 && (
        <p className='text-muted-foreground'>ตอนนี้ยังไม่มีงานที่เปิดจอง</p>
      )}
      {events?.map((e) => (
        <EventLink
          key={e.id}
          mode={mode}
          slug={e.slug}
          className='rounded-xl border p-5 transition hover:bg-muted/50'
        >
          <div className='text-xl font-bold'>{e.name}</div>
          <div className='text-sm text-muted-foreground'>
            {e.starts_at &&
              format(new Date(e.starts_at), 'd MMMM yyyy', { locale: th })}
            {e.venue && ` · ${e.venue}`}
            {e.status !== 'open' && ' · ปิดจองแล้ว'}
          </div>
        </EventLink>
      ))}
    </div>
  )
  if (mode === 'staff')
    return (
      <AdminPage title='จองโต๊ะ' desc={TITLE.staff}>
        <div className='max-w-2xl'>{list}</div>
      </AdminPage>
    )
  return (
    <div className='min-h-svh bg-background'>
      <BookingHeader />
      <main className='mx-auto grid max-w-2xl gap-4 px-4 py-12'>
        <h1 className='text-3xl font-extrabold'>{TITLE[mode]}</h1>
        {list}
      </main>
    </div>
  )
}
