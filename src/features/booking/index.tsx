import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CalendarDays, MapPin, Receipt, Store, Ticket } from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPage } from '@/features/events/components/admin-page'
import { useTables, useTablesRealtime } from '@/features/events/data/api'
import type { BoothTable } from '@/features/events/data/types'
import { LookupForm } from '@/features/pay/lookup-form'
import { priceOf, useBookedLogos, usePublicEvent } from './api'
import { BookingHeader } from './components/booking-header'
import { BookingPlan, PlanLegend } from './components/booking-plan'
import { Cart } from './components/cart'
import { CheckoutDialog } from './components/checkout-dialog'
import { EventAlertBanner } from './components/event-alert-banner'
import { LastUpdated } from './components/last-updated'
import { LiveCountdown } from './components/live-countdown'
import { VenueGallery } from './components/venue-gallery'
import { ZoneCards } from './components/zone-cards'

type Mode = {
  /**
   * book: the public booking page, customers pick tables and book.
   * view: the public shop map, look only and tap shops.
   * staff: back office, staff pick tables and book for a customer.
   */
  mode?: 'book' | 'view' | 'staff'
}

export function BookTables({ slug, mode = 'book' }: { slug: string } & Mode) {
  const { data, isLoading, error } = usePublicEvent(slug)
  const { t } = useI18n()
  const Shell = mode === 'staff' ? StaffShell : PublicShell

  if (isLoading)
    return (
      <Shell>
        <Skeleton className='h-[70vh] rounded-xl' />
      </Shell>
    )
  if (error || !data)
    return (
      <Shell>
        <div className='grid place-items-center gap-2 py-24 text-center'>
          <h1 className='text-2xl font-bold'>{t('book.notFound.title')}</h1>
          <p className='text-muted-foreground'>
            {error?.message ?? t('book.notFound.desc')}
          </p>
        </div>
      </Shell>
    )
  return <BookingView {...data} mode={mode} />
}

function BookingView({
  event,
  zones,
  shapes,
  mode = 'book',
}: NonNullable<ReturnType<typeof usePublicEvent>['data']> & Mode) {
  const { t, money, date } = useI18n()
  const staff = mode === 'staff'
  const canBook = mode !== 'view'
  const Shell = staff ? StaffShell : PublicShell
  const { data: tables = [], dataUpdatedAt } = useTables(event.id)
  const { connected } = useTablesRealtime(event.id)
  const bookedKey = tables
    .filter((t) => t.status === 'booked')
    .map((t) => t.id)
    .sort()
    .join(',')
  const { data: logos } = useBookedLogos(event.id, bookedKey)
  const [activeZone, setActiveZone] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [checkout, setCheckout] = useState(false)
  const [slipOpen, setSlipOpen] = useState(false)
  const isOpen = event.status === 'open'

  // drop picks that someone else just took
  const selected = useMemo(() => {
    const free = new Set(
      tables.filter((t) => t.status === 'available').map((t) => t.id)
    )
    return new Set([...picked].filter((id) => free.has(id)))
  }, [picked, tables])
  const selectedTables = tables
    .filter((t) => selected.has(t.id))
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))

  const zoneStats = zones.map((zone) => {
    const zt = tables.filter(
      (t) => t.zone_id === zone.id && t.status !== 'blocked'
    )
    return {
      zone,
      total: zt.length,
      available: zt.filter((t) => t.status === 'available').length,
    }
  })
  const sellable = tables.filter((t) => t.status !== 'blocked')
  const counts = {
    free: sellable.filter((t) => t.status === 'available').length,
    booked: sellable.filter((t) => t.status === 'booked').length,
    held: sellable.filter((t) => t.status === 'held').length,
    total: sellable.length,
  }

  const toggle = (tb: BoothTable) => {
    if (!isOpen) return toast.info(t('book.notOpen'))
    setPicked((p) => {
      const n = new Set([...p].filter((id) => selected.has(id)))
      if (n.has(tb.id)) n.delete(tb.id)
      else n.add(tb.id)
      return n
    })
  }

  return (
    <Shell>
      {/* hero */}
      <section className='relative isolate overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-background to-background p-6 sm:p-8'>
        {/* faded brand logo behind the hero */}
        <img
          src='/images/mayucard-logo-bg.webp'
          alt=''
          aria-hidden
          className='pointer-events-none absolute inset-0 -z-10 size-full object-contain opacity-15 select-none dark:opacity-25'
        />
        <div className='flex flex-wrap items-end justify-between gap-4'>
          <div className='flex min-w-0 flex-1 basis-full flex-col gap-5 lg:basis-0'>
            {event.alert_enabled && event.alert_text?.trim() && (
              <EventAlertBanner text={event.alert_text} />
            )}
            <div className='flex items-center gap-4'>
              {event.logo_url && (
                <img
                  src={event.logo_url}
                  alt={t('book.logoAlt', { name: event.name })}
                  className='size-20 shrink-0 rounded-xl border bg-background object-contain p-1 shadow-sm sm:size-24'
                />
              )}
              <div>
                <p className='text-sm font-medium tracking-widest text-muted-foreground uppercase'>
                  {staff
                    ? 'จองโต๊ะให้ลูกค้า'
                    : canBook
                      ? t('book.kicker.book')
                      : t('book.kicker.view')}
                </p>
                <h1 className='mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl'>
                  {event.name}
                </h1>
                <div className='mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground'>
                  {event.starts_at && (
                    <span className='flex items-center gap-1.5'>
                      <CalendarDays className='size-4' />
                      {date(event.starts_at, 'eventLong')}
                    </span>
                  )}
                  {event.venue && (
                    <span className='flex items-center gap-1.5'>
                      <MapPin className='size-4' /> {event.venue}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className='flex flex-col items-start gap-3 sm:items-end'>
            {event.countdown_at && (
              <LiveCountdown
                at={event.countdown_at}
                label={event.countdown_label}
              />
            )}
            <Button variant='outline' onClick={() => setSlipOpen(true)}>
              <Receipt /> {t('book.payMore')}
            </Button>
          </div>
        </div>
        <div className='mt-6 flex flex-wrap gap-2'>
          <Pill
            value={counts.free}
            label={t('book.pill.free')}
            tone='text-emerald-600 dark:text-emerald-400'
          />
          <Pill
            value={counts.held}
            label={t('book.pill.held')}
            tone='text-amber-600 dark:text-amber-400'
          />
          <Pill value={counts.booked} label={t('book.pill.booked')} />
          <Pill value={counts.total} label={t('book.pill.total')} />
          <Pill value={zones.length} label={t('book.pill.zones')} />
        </div>
        {canBook && !isOpen && (
          <p className='mt-4 rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-800 dark:text-amber-300'>
            {t('book.notOpenBanner')}
          </p>
        )}
        {!canBook && (
          <div className='mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-primary/10 px-3 py-2 text-sm'>
            <Store className='size-4 shrink-0' />
            <span className='flex-1'>{t('book.viewHint')}</span>
            <Button asChild size='sm'>
              <Link to='/book/$slug' params={{ slug: event.slug }}>
                <Ticket /> {t('book.goBook')}
              </Link>
            </Button>
          </div>
        )}
      </section>

      <VenueGallery photos={event.venue_photos ?? []} venue={event.venue} />

      {/* zone filter */}
      <section className='grid gap-3'>
        <div className='flex items-center justify-between'>
          <h2 className='text-lg font-semibold'>{t('book.pickZone')}</h2>
          {activeZone && (
            <button
              type='button'
              className='text-sm text-muted-foreground underline'
              onClick={() => setActiveZone(null)}
            >
              {t('book.allZones')}
            </button>
          )}
        </div>
        <ZoneCards
          stats={zoneStats}
          active={activeZone}
          onChange={setActiveZone}
        />
      </section>

      {/* plan + cart */}
      <section
        className={cn(
          'grid gap-4',
          canBook && 'lg:grid-cols-[minmax(0,1fr)_340px]'
        )}
      >
        <div className='flex min-w-0 flex-col gap-3'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
              <h2 className='text-lg font-semibold'>{t('book.plan')}</h2>
              <LastUpdated at={dataUpdatedAt} connected={connected} />
            </div>
            <PlanLegend readOnly={!canBook} />
          </div>
          <BookingPlan
            event={event}
            zones={zones}
            tables={tables}
            shapes={shapes}
            activeZone={activeZone}
            selected={selected}
            onToggle={toggle}
            onClear={canBook ? () => setPicked(new Set()) : undefined}
            logos={logos}
            readOnly={!canBook}
            saveImage={staff}
          />
        </div>
        {canBook && (
          <div className='hidden lg:block'>
            <div className='sticky top-4'>
              <Cart
                tables={selectedTables}
                zones={zones}
                disabled={!isOpen}
                onRemove={toggle}
                onClear={() => setPicked(new Set())}
                onCheckout={() => setCheckout(true)}
              />
            </div>
          </div>
        )}
      </section>

      {canBook && (
        <>
          {/* mobile bottom bar */}
          <div
            className={cn(
              'fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur transition-transform lg:hidden',
              selectedTables.length ? 'translate-y-0' : 'translate-y-full'
            )}
          >
            <div className='mx-auto flex max-w-3xl items-center gap-3'>
              <div className='min-w-0 flex-1'>
                <div className='truncate text-sm font-medium'>
                  {selectedTables.map((t) => t.code).join(', ')}
                </div>
                <div className='text-xl font-bold tabular-nums'>
                  {money(
                    selectedTables.reduce((s, tb) => s + priceOf(tb, zones), 0)
                  )}
                </div>
              </div>
              <Button
                size='lg'
                onClick={() => setCheckout(true)}
                disabled={!isOpen}
              >
                {t('book.bookN', { n: selectedTables.length })}
              </Button>
            </div>
          </div>
          <div className='h-20 lg:hidden' />

          <CheckoutDialog
            open={checkout}
            onOpenChange={setCheckout}
            event={event}
            tables={selectedTables}
            zones={zones}
            onBooked={() => setPicked(new Set())}
            prefill={!staff}
          />
        </>
      )}
      <Dialog open={slipOpen} onOpenChange={setSlipOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('book.payMore')}</DialogTitle>
            <DialogDescription>{t('book.lookupDesc')}</DialogDescription>
          </DialogHeader>
          <LookupForm onFound={() => setSlipOpen(false)} />
        </DialogContent>
      </Dialog>
    </Shell>
  )
}

function Pill({
  value,
  label,
  tone,
}: {
  value: number
  label: string
  tone?: string
}) {
  return (
    <span className='inline-flex items-baseline gap-1.5 rounded-full border bg-background/80 px-4 py-1.5 text-sm shadow-sm'>
      <b className={cn('text-base tabular-nums', tone)}>{value}</b>
      <span className='text-muted-foreground'>{label}</span>
    </span>
  )
}

function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className='min-h-svh bg-background'>
      <BookingHeader />
      <main className='mx-auto grid max-w-7xl gap-6 px-4 py-6'>{children}</main>
    </div>
  )
}

function StaffShell({ children }: { children: React.ReactNode }) {
  return (
    <AdminPage
      title='จองโต๊ะ'
      desc='เลือกโต๊ะแล้วกรอกข้อมูลร้านเพื่อจองให้ลูกค้า'
      fluid
    >
      <div className='grid gap-6'>{children}</div>
    </AdminPage>
  )
}
