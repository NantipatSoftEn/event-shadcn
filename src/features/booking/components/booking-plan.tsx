import { useEffect, useRef, useState } from 'react'
import { Eraser, Maximize, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { BoothLogo } from '@/features/booking/api'
import type {
  BoothTable,
  LayoutShape,
  McEvent,
  Zone,
} from '@/features/events/data/types'
import { ShapeSvg } from '@/features/events/layout/svg-items'

type Props = {
  event: McEvent
  zones: Zone[]
  tables: BoothTable[]
  shapes: LayoutShape[]
  activeZone: string | null
  selected: Set<string>
  onToggle: (t: BoothTable) => void
  /** unpick every selected table */
  onClear?: () => void
  /** shop logos of confirmed bookings, by table id */
  logos?: Map<string, BoothLogo>
}

const GOLD = '#f5b301'

/** The floorplan customers tap to pick tables. */
export function BookingPlan({
  event,
  zones,
  tables,
  shapes,
  activeZone,
  selected,
  onToggle,
  onClear,
  logos,
}: Props) {
  const W = event.canvas_width
  const H = event.canvas_height
  const box = useRef<HTMLDivElement>(null)
  // null = follow the frame width; a number = the customer zoomed by hand
  const [zoom, setZoom] = useState<number | null>(null)
  const [fitZoom, setFitZoom] = useState(1)
  // the booked table whose shop popup is open
  const [shopOf, setShopOf] = useState<BoothTable | null>(null)
  const zoneById = new Map(zones.map((z) => [z.id, z]))

  // crop to what is actually drawn so the plan fills the frame
  const items = [...tables, ...shapes]
  const pad = 30
  const minX = items.length ? Math.min(...items.map((i) => i.x)) - pad : 0
  const minY = items.length ? Math.min(...items.map((i) => i.y)) - pad : 0
  const maxX = items.length ? Math.max(...items.map((i) => i.x + i.w)) + pad : W
  const maxY = items.length ? Math.max(...items.map((i) => i.y + i.h)) + pad : H
  const vw = maxX - minX
  const vh = maxY - minY

  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth - 2
      // phones: keep tables big enough to tap, the frame scrolls sideways
      setFitZoom(Math.min(2, Math.max(w / vw, w < 640 ? 0.5 : 0)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [vw])

  const fit = () => setZoom(null)
  const z = zoom ?? fitZoom

  return (
    <div className='relative'>
      <div
        ref={box}
        className='max-h-[70vh] overflow-auto rounded-xl border bg-[radial-gradient(circle,var(--border)_1px,transparent_1px)] [background-size:18px_18px]'
      >
        <svg
          width={vw * z}
          height={vh * z}
          viewBox={`${minX} ${minY} ${vw} ${vh}`}
          role='group'
          aria-label={`ผัง ${event.name}`}
          className='block select-none'
        >
          <defs>
            <pattern
              id='bk-hatch'
              width='8'
              height='8'
              patternUnits='userSpaceOnUse'
              patternTransform='rotate(45)'
            >
              <rect width='8' height='8' fill='#a1a1aa' />
              <path d='M0 0V8' stroke='#e4e4e7' strokeWidth='3' />
            </pattern>
          </defs>
          {event.floorplan_url && (
            <image
              href={event.floorplan_url}
              width={W}
              height={H}
              opacity={0.25}
              preserveAspectRatio='xMidYMid meet'
            />
          )}
          {shapes.map((s) => (
            <ShapeSvg key={s.id} shape={s} />
          ))}
          {tables.map((t) => {
            const zone = t.zone_id ? zoneById.get(t.zone_id) : undefined
            const free = t.status === 'available'
            const mine = selected.has(t.id)
            const dim = activeZone !== null && t.zone_id !== activeZone
            const fill = mine
              ? zone?.color
              : t.status === 'booked'
                ? '#71717a'
                : free
                  ? zone?.color
                  : 'url(#bk-hatch)'
            const fs = Math.max(
              9,
              Math.min(t.h * 0.4, (t.w / Math.max(t.code.length, 2)) * 1.45)
            )
            const price = t.price_override ?? zone?.price ?? 0
            const booked = t.status === 'booked'
            const shop = booked ? logos?.get(t.id) : undefined
            const logo = shop?.url
            const r = Math.min(7, t.h / 5)
            // booked tables with a logo open the shop popup instead
            const tappable = free || !!logo
            const activate = () => {
              if (free) onToggle(t)
              else if (logo) setShopOf(t)
            }
            const strip = Math.min(15, Math.max(11, t.h * 0.26))
            const label =
              t.status === 'booked'
                ? 'จองแล้ว'
                : t.status === 'held'
                  ? 'มีคนกำลังจอง'
                  : t.status === 'blocked'
                    ? 'ไม่เปิดจอง'
                    : `฿${price.toLocaleString('th-TH')}`
            return (
              <g
                key={t.id}
                role={logo ? 'button' : 'checkbox'}
                aria-checked={logo ? undefined : mine}
                aria-disabled={!tappable}
                aria-label={
                  logo
                    ? `${t.code} ${shop?.shopName ?? 'ร้านค้า'} ดูร้าน`
                    : `${t.code} ${label}`
                }
                tabIndex={tappable && !dim ? 0 : -1}
                onClick={activate}
                onKeyDown={(e) => {
                  if (tappable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    activate()
                  }
                }}
                className='outline-none [&:focus-visible>rect]:stroke-foreground'
                style={{
                  cursor: tappable ? 'pointer' : 'not-allowed',
                  // a booked table with a logo stays readable: only its gray tile is faded
                  opacity: dim ? 0.18 : booked && !logo ? 0.45 : 1,
                  transition: 'opacity .2s',
                }}
              >
                <title>
                  {logo
                    ? `${t.code} · ${shop?.shopName ?? 'ร้านค้า'} · แตะเพื่อดูร้าน`
                    : `${t.code} · ${zone?.name ?? ''} · ${label}`}
                </title>
                <rect
                  x={t.x}
                  y={t.y}
                  width={t.w}
                  height={t.h}
                  rx={r}
                  // a logo sits on a white tile so it reads at full size
                  fill={logo ? '#fff' : (fill ?? '#64748b')}
                  stroke={mine ? GOLD : logo ? '#a1a1aa' : 'transparent'}
                  strokeWidth={mine ? 5 : logo ? 1.5 : 3}
                />
                {logo && (
                  <>
                    {/* the logo fills the whole table */}
                    <image
                      href={logo}
                      x={t.x + 2}
                      y={t.y + 2}
                      width={t.w - 4}
                      height={t.h - 4}
                      preserveAspectRatio='xMidYMid meet'
                      pointerEvents='none'
                    />
                    {/* table code in a thin dark strip along the bottom */}
                    <path
                      d={`M${t.x} ${t.y + t.h - strip}h${t.w}v${strip - r}a${r} ${r} 0 0 1 -${r} ${r}h-${t.w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}z`}
                      fill='#18181b'
                      opacity={0.72}
                      pointerEvents='none'
                    />
                  </>
                )}
                <text
                  x={t.x + t.w / 2}
                  y={logo ? t.y + t.h - strip / 2 : t.y + t.h / 2}
                  dominantBaseline='central'
                  textAnchor='middle'
                  fontSize={logo ? Math.min(strip - 3, fs) : fs}
                  fontWeight={700}
                  fill={
                    t.status === 'held' || t.status === 'blocked'
                      ? '#3f3f46'
                      : '#fff'
                  }
                  pointerEvents='none'
                >
                  {t.code}
                </text>
                {mine && (
                  <g pointerEvents='none'>
                    <circle cx={t.x + t.w} cy={t.y} r={11} fill={GOLD} />
                    <path
                      d={`M${t.x + t.w - 5} ${t.y}l3.5 3.5l6-7`}
                      stroke='#fff'
                      strokeWidth={2.6}
                      fill='none'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    />
                  </g>
                )}
              </g>
            )
          })}
        </svg>
      </div>
      {onClear && selected.size > 0 && (
        <Button
          size='sm'
          variant='secondary'
          className='absolute start-3 top-3 h-9 shadow'
          onClick={onClear}
        >
          <Eraser />
          เคลียร์ที่เลือก ({selected.size})
        </Button>
      )}
      <ShopDialog
        table={shopOf}
        tables={tables}
        logos={logos}
        zoneName={
          shopOf?.zone_id ? zoneById.get(shopOf.zone_id)?.name : undefined
        }
        onClose={() => setShopOf(null)}
      />
      <div className='absolute end-3 top-3 flex flex-col gap-1.5'>
        <Button
          size='icon'
          variant='secondary'
          className='size-9 shadow'
          aria-label='ซูมเข้า'
          onClick={() => setZoom(Math.min(3, z * 1.25))}
        >
          <ZoomIn />
        </Button>
        <Button
          size='icon'
          variant='secondary'
          className='size-9 shadow'
          aria-label='ซูมออก'
          onClick={() => setZoom(Math.max(0.2, z / 1.25))}
        >
          <ZoomOut />
        </Button>
        <Button
          size='icon'
          variant='secondary'
          className='size-9 shadow'
          aria-label='ดูทั้งผัง'
          onClick={fit}
        >
          <Maximize />
        </Button>
      </div>
    </div>
  )
}

/** Popup with the shop's logo and name, opened by tapping one of its tables. */
function ShopDialog({
  table,
  tables,
  logos,
  zoneName,
  onClose,
}: {
  table: BoothTable | null
  tables: BoothTable[]
  logos?: Map<string, BoothLogo>
  zoneName?: string
  onClose: () => void
}) {
  // keep the last shop while the dialog animates closed
  const [last, setLast] = useState<BoothTable | null>(table)
  if (table && table !== last) setLast(table)
  const t = table ?? last
  const shop = t ? logos?.get(t.id) : undefined
  // every table of the same booking, so the popup lists the shop's whole spot
  const codes = t
    ? tables
        .filter((o) => {
          const s = logos?.get(o.id)
          return (
            o.id === t.id || (!!s?.bookingId && s.bookingId === shop?.bookingId)
          )
        })
        .map((o) => o.code)
        .sort((a, b) => a.localeCompare(b, 'th', { numeric: true }))
    : []
  const name = shop?.shopName ?? 'ร้านค้า'
  return (
    <Dialog open={!!table} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader className='items-center text-center sm:text-center'>
          <DialogTitle className='text-xl'>{name}</DialogTitle>
          <DialogDescription>
            {'โต๊ะ '}
            {codes.join(', ')}
            {zoneName ? ` · ${zoneName}` : ''}
          </DialogDescription>
        </DialogHeader>
        {shop && (
          <div className='mx-auto flex aspect-square w-full max-w-64 items-center justify-center overflow-hidden rounded-xl border bg-white p-3'>
            <img
              src={shop.url}
              alt={`โลโก้ ${name}`}
              className='max-h-full max-w-full object-contain'
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function PlanLegend() {
  const item = (swatch: React.ReactNode, label: string) => (
    <span className='flex items-center gap-1.5'>
      {swatch}
      {label}
    </span>
  )
  return (
    <div className='flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground'>
      {item(
        <span className='size-3.5 rounded bg-gradient-to-br from-rose-500 via-amber-500 to-sky-500' />,
        'ว่าง (สีตามโซน)'
      )}
      {item(
        <span className='size-3.5 rounded bg-rose-500 ring-2 ring-[#f5b301] ring-offset-1 ring-offset-background' />,
        'ที่คุณเลือก'
      )}
      {item(<span className='size-3.5 rounded bg-zinc-500/50' />, 'จองแล้ว')}
      {item(
        <span className='size-3.5 rounded bg-[repeating-linear-gradient(45deg,#a1a1aa_0_3px,#e4e4e7_3px_6px)]' />,
        'มีคนกำลังจอง / ไม่เปิดจอง'
      )}
    </div>
  )
}
