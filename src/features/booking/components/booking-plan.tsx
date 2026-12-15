import { useEffect, useRef, useState } from 'react'
import {
  Eraser,
  ImageDown,
  Loader2,
  Maximize,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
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
import { renderPlanPng, shareOrDownload } from './plan-image'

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
  /** customers' view: tables cannot be picked, only shops can be tapped */
  readOnly?: boolean
  /** show a button that saves the plan as a PNG (staff send it to customers) */
  saveImage?: boolean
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
  readOnly,
  saveImage,
}: Props) {
  const { t, money, date } = useI18n()
  const svgRef = useRef<SVGSVGElement>(null)
  const [saving, setSaving] = useState(false)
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
  // round logos are bigger than their tables: leave room for them
  const pins = new Map(
    tables
      .filter((t) => t.status === 'booked' && logos?.has(t.id))
      .map((t) => [t.id, pinOf(t)])
  )
  const pinBoxes = [...pins.values()].map((p) => ({
    y: p.cy - p.rad,
    b: p.cy + p.rad,
  }))
  const minY = items.length
    ? Math.min(...items.map((i) => i.y), ...pinBoxes.map((p) => p.y)) - pad
    : 0
  const maxX = items.length ? Math.max(...items.map((i) => i.x + i.w)) + pad : W
  const maxY = items.length
    ? Math.max(...items.map((i) => i.y + i.h), ...pinBoxes.map((p) => p.b)) +
      pad
    : H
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

  const save = async () => {
    const svg = svgRef.current
    if (!svg || saving) return
    setSaving(true)
    try {
      const sellable = tables.filter((tb) => tb.status !== 'blocked')
      const now = new Date()
      const blob = await renderPlanPng(svg, {
        title: event.name,
        subtitle: t('plan.imageAsOf', { at: date(now, 'dateTime') }),
        summary: t('plan.imageSummary', {
          free: sellable.filter((tb) => tb.status === 'available').length,
          booked: sellable.filter((tb) => tb.status === 'booked').length,
        }),
        legend: [
          ...zones.map((zn) => ({
            color: zn.color,
            label: t('plan.imageFree', { zone: zn.name }),
          })),
          { color: '#71717a', label: t('legend.booked'), faded: true },
          ...(tables.some((tb) => tb.status === 'held')
            ? [{ color: '#a1a1aa', label: t('plan.held') }]
            : []),
        ],
      })
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
      await shareOrDownload(blob, `${event.slug}-plan-${stamp}.png`)
    } catch {
      toast.error(t('plan.saveFailed'))
    } finally {
      setSaving(false)
    }
  }
  const z = zoom ?? fitZoom

  return (
    <div className='relative min-w-0'>
      {/* contain:inline-size: the frame's width comes from its parent, never from the plan,
          or the measure below would feed back into itself (zoom keeps changing, phones hang) */}
      <div
        ref={box}
        className='max-h-[70vh] overflow-auto rounded-xl border bg-[radial-gradient(circle,var(--border)_1px,transparent_1px)] [background-size:18px_18px] [contain:inline-size]'
      >
        <svg
          ref={svgRef}
          width={vw * z}
          height={vh * z}
          viewBox={`${minX} ${minY} ${vw} ${vh}`}
          role='group'
          aria-label={t('plan.aria', { name: event.name })}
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
            <filter id='bk-shadow' x='-30%' y='-30%' width='160%' height='160%'>
              <feDropShadow
                dx='0'
                dy='2'
                stdDeviation='2.5'
                floodColor='#000'
                floodOpacity='0.3'
              />
            </filter>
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
          {tables.map((tb) => {
            const zone = tb.zone_id ? zoneById.get(tb.zone_id) : undefined
            const free = tb.status === 'available'
            const mine = selected.has(tb.id)
            const dim = activeZone !== null && tb.zone_id !== activeZone
            const fill = mine
              ? zone?.color
              : tb.status === 'booked'
                ? '#71717a'
                : free
                  ? zone?.color
                  : 'url(#bk-hatch)'
            const fs = Math.max(
              9,
              Math.min(tb.h * 0.4, (tb.w / Math.max(tb.code.length, 2)) * 1.45)
            )
            const price = tb.price_override ?? zone?.price ?? 0
            const booked = tb.status === 'booked'
            const shop = booked ? logos?.get(tb.id) : undefined
            const r = Math.min(7, tb.h / 5)
            // free tables are picked (not in view-only mode); a shop's table opens its popup
            const pickable = free && !readOnly
            const tappable = pickable || !!shop
            const activate = () => {
              if (pickable) onToggle(tb)
              else if (shop) setShopOf(tb)
            }
            const label =
              tb.status === 'booked'
                ? t('plan.booked')
                : tb.status === 'held'
                  ? t('plan.held')
                  : tb.status === 'blocked'
                    ? t('plan.blocked')
                    : money(price)
            return (
              <g
                key={tb.id}
                data-plan-item={booked ? 'booked' : 'table'}
                role={shop || readOnly ? 'button' : 'checkbox'}
                aria-checked={shop || readOnly ? undefined : mine}
                aria-disabled={!tappable}
                aria-label={
                  shop
                    ? t('plan.viewShopAria', {
                        code: tb.code,
                        shop: shop.shopName ?? t('plan.shop'),
                      })
                    : `${tb.code} ${label}`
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
                  cursor: tappable
                    ? 'pointer'
                    : readOnly
                      ? 'default'
                      : 'not-allowed',
                  opacity: dim ? 0.18 : booked ? 0.45 : 1,
                  transition: 'opacity .2s',
                }}
              >
                <title>
                  {shop
                    ? t('plan.shopTitle', {
                        code: tb.code,
                        shop: shop.shopName ?? t('plan.shop'),
                      })
                    : `${tb.code} · ${zone?.name ?? ''} · ${label}`}
                </title>
                <rect
                  x={tb.x}
                  y={tb.y}
                  width={tb.w}
                  height={tb.h}
                  rx={r}
                  fill={fill ?? '#64748b'}
                  data-picked={mine || undefined}
                  stroke={mine ? GOLD : 'transparent'}
                  strokeWidth={mine ? 5 : 3}
                />
                {
                  <text
                    x={tb.x + tb.w / 2}
                    y={tb.y + tb.h / 2}
                    dominantBaseline='central'
                    textAnchor='middle'
                    fontSize={fs}
                    fontWeight={700}
                    fill={
                      tb.status === 'held' || tb.status === 'blocked'
                        ? '#3f3f46'
                        : '#fff'
                    }
                    pointerEvents='none'
                  >
                    {tb.code}
                  </text>
                }
                {mine && (
                  <g pointerEvents='none' data-pick-mark>
                    <circle cx={tb.x + tb.w} cy={tb.y} r={11} fill={GOLD} />
                    <path
                      d={`M${tb.x + tb.w - 5} ${tb.y}l3.5 3.5l6-7`}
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
          {/* shop logos: a round badge bigger than the table, centered on it over the code, drawn over everything */}
          {tables.map((tb) => {
            const shop = tb.status === 'booked' ? logos?.get(tb.id) : undefined
            const pin = pins.get(tb.id)
            if (!shop || !pin) return null
            const dim = activeZone !== null && tb.zone_id !== activeZone
            const { cx, cy, rad } = pin
            const img = rad * 1.64
            return (
              <g
                key={`logo-${tb.id}`}
                data-plan-item='logo'
                onClick={() => setShopOf(tb)}
                aria-hidden
                style={{
                  cursor: 'pointer',
                  opacity: dim ? 0.18 : 1,
                  transition: 'opacity .2s',
                }}
              >
                <title>
                  {t('plan.shopTitle', {
                    code: tb.code,
                    shop: shop.shopName ?? t('plan.shop'),
                  })}
                </title>
                <clipPath id={`bk-logo-${tb.id}`}>
                  <circle cx={cx} cy={cy} r={rad - 2.5} />
                </clipPath>
                <circle
                  cx={cx}
                  cy={cy}
                  r={rad}
                  fill='#fff'
                  stroke='#a1a1aa'
                  strokeWidth={2}
                  filter='url(#bk-shadow)'
                />
                <image
                  href={shop.url}
                  x={cx - img / 2}
                  y={cy - img / 2}
                  width={img}
                  height={img}
                  preserveAspectRatio='xMidYMid meet'
                  clipPath={`url(#bk-logo-${tb.id})`}
                />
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
          {t('plan.clearPicked', { n: selected.size })}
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
        {saveImage && (
          <Button
            size='icon'
            variant='secondary'
            className='size-9 shadow'
            aria-label={t('plan.saveImage')}
            title={t('plan.saveImage')}
            disabled={saving}
            onClick={save}
          >
            {saving ? <Loader2 className='animate-spin' /> : <ImageDown />}
          </Button>
        )}
        <Button
          size='icon'
          variant='secondary'
          className='size-9 shadow'
          aria-label={t('plan.zoomIn')}
          onClick={() => setZoom(Math.min(3, z * 1.25))}
        >
          <ZoomIn />
        </Button>
        <Button
          size='icon'
          variant='secondary'
          className='size-9 shadow'
          aria-label={t('plan.zoomOut')}
          onClick={() => setZoom(Math.max(0.2, z / 1.25))}
        >
          <ZoomOut />
        </Button>
        <Button
          size='icon'
          variant='secondary'
          className='size-9 shadow'
          aria-label={t('plan.fit')}
          onClick={fit}
        >
          <Maximize />
        </Button>
      </div>
    </div>
  )
}

/**
 * A shop's round logo: centered on its table, bigger than the table, covering the table code.
 * Drawn over everything, so it may also cover a bit of the tables around it.
 */
function pinOf(t: BoothTable) {
  const rad = (Math.max(t.w, t.h) * 0.85) / 2
  return { cx: t.x + t.w / 2, cy: t.y + t.h / 2, rad }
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
  const { t } = useI18n()
  // keep the last shop while the dialog animates closed
  const [last, setLast] = useState<BoothTable | null>(table)
  if (table && table !== last) setLast(table)
  const tb = table ?? last
  const shop = tb ? logos?.get(tb.id) : undefined
  // every table of the same booking, so the popup lists the shop's whole spot
  const codes = tb
    ? tables
        .filter((o) => {
          const s = logos?.get(o.id)
          return (
            o.id === tb.id ||
            (!!s?.bookingId && s.bookingId === shop?.bookingId)
          )
        })
        .map((o) => o.code)
        .sort((a, b) => a.localeCompare(b, 'th', { numeric: true }))
    : []
  const name = shop?.shopName ?? t('plan.shop')
  return (
    <Dialog open={!!table} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-sm'>
        <DialogHeader className='items-center text-center sm:text-center'>
          <DialogTitle className='text-xl'>{name}</DialogTitle>
          <DialogDescription>
            {t('plan.tables', { codes: codes.join(', ') })}
            {zoneName ? ` · ${zoneName}` : ''}
          </DialogDescription>
        </DialogHeader>
        {shop && (
          <div className='mx-auto flex aspect-square w-full max-w-64 items-center justify-center overflow-hidden rounded-xl border bg-white p-3'>
            <img
              src={shop.url}
              alt={t('book.logoAlt', { name })}
              className='max-h-full max-w-full object-contain'
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function PlanLegend({ readOnly }: { readOnly?: boolean }) {
  const { t } = useI18n()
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
        t('legend.free')
      )}
      {!readOnly &&
        item(
          <span className='size-3.5 rounded bg-rose-500 ring-2 ring-[#f5b301] ring-offset-1 ring-offset-background' />,
          t('legend.mine')
        )}
      {item(
        <span className='size-3.5 rounded bg-zinc-500/50' />,
        t('legend.booked')
      )}
      {item(
        <span className='size-3.5 rounded bg-[repeating-linear-gradient(45deg,#a1a1aa_0_3px,#e4e4e7_3px_6px)]' />,
        t('legend.heldBlocked')
      )}
    </div>
  )
}
