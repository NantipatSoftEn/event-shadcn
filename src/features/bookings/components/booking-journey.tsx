import { useMemo } from 'react'
import { format } from 'date-fns'
import { ChevronDown, Route } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { StatusBadge } from '@/features/events/components/status-badge'
import { bookingStatusLabel } from '@/features/events/data/constants'
import type {
  BookingStatus,
  BookingWithDetails,
} from '@/features/events/data/types'
import { buildJourney, type JourneyEvent } from '../journey'

const W = 92
const H = 34

/** Where each status sits on the map (top-left of its box). */
const NODES: Record<BookingStatus, { x: number; y: number }> = {
  pending_payment: { x: 22, y: 24 },
  awaiting_review: { x: 158, y: 24 },
  partially_paid: { x: 294, y: 24 },
  confirmed: { x: 430, y: 24 },
  // between "pending" and "review": a bad slip goes back either way
  rejected: { x: 90, y: 124 },
  cancelled: { x: 294, y: 124 },
  expired: { x: 430, y: 124 },
}

/** The usual ways through, drawn faintly so the booking's own path stands out. */
const USUAL: [BookingStatus, BookingStatus][] = [
  ['pending_payment', 'awaiting_review'],
  ['awaiting_review', 'partially_paid'],
  ['partially_paid', 'confirmed'],
  ['awaiting_review', 'rejected'],
  ['rejected', 'awaiting_review'],
  ['rejected', 'pending_payment'],
]

/** Box fill / outline / text per status (SVG classes). */
const TONE: Record<BookingStatus, string> = {
  pending_payment: 'fill-amber-500/15 stroke-amber-500',
  awaiting_review: 'fill-violet-500/15 stroke-violet-500',
  partially_paid: 'fill-sky-500/15 stroke-sky-500',
  confirmed: 'fill-emerald-500/15 stroke-emerald-500',
  rejected: 'fill-red-500/15 stroke-red-500',
  cancelled: 'fill-zinc-500/15 stroke-zinc-500',
  expired: 'fill-zinc-500/15 stroke-zinc-500',
}

const center = (s: BookingStatus) => ({
  x: NODES[s].x + W / 2,
  y: NODES[s].y + H / 2,
})

/** Where the line from a box's centre towards (dx, dy) leaves the box. */
function edgeOf(s: BookingStatus, dx: number, dy: number, pad = 3) {
  const c = center(s)
  const sx = dx === 0 ? Infinity : (W / 2 + pad) / Math.abs(dx)
  const sy = dy === 0 ? Infinity : (H / 2 + pad) / Math.abs(dy)
  const k = Math.min(sx, sy)
  return { x: c.x + dx * k, y: c.y + dy * k }
}

/** A gently bent arrow from one box to another; A->B and B->A bend apart. */
function arrowPath(from: BookingStatus, to: BookingStatus) {
  const a = center(from)
  const b = center(to)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  // bend to the left of the direction of travel; more for long hops
  const bend = len > 160 ? 46 : 12
  const nx = -dy / len
  const ny = dx / len
  const mx = (a.x + b.x) / 2 + nx * bend
  const my = (a.y + b.y) / 2 + ny * bend
  const p0 = edgeOf(from, mx - a.x, my - a.y)
  const p1 = edgeOf(to, mx - b.x, my - b.y, 5)
  return `M${p0.x},${p0.y} Q${mx},${my} ${p1.x},${p1.y}`
}

export function BookingJourney({ booking }: { booking: BookingWithDetails }) {
  const j = useMemo(() => buildJourney(booking), [booking])
  const visited = new Set(j.path)
  const current = booking.status
  // each arrow the booking took, with the step numbers it was taken at
  const moveKeys = new Map<string, number[]>()
  j.moves.forEach((m, i) => {
    const k = `${m.from}>${m.to}`
    moveKeys.set(k, [...(moveKeys.get(k) ?? []), i + 1])
  })
  // number of the arrow each status change took (the first status has none)
  let k = 0
  const steps = j.events.map((e) => (e.to ? k++ : -1))
  const faint = USUAL.filter(([f, t]) => !moveKeys.has(`${f}>${t}`))

  return (
    <section className='grid gap-3 rounded-md border p-3'>
      <h3 className='flex items-center gap-2 font-semibold'>
        <Route className='size-4' /> เส้นทางการจอง
      </h3>

      <svg
        viewBox='0 0 532 180'
        className='w-full'
        role='img'
        aria-label={`เส้นทาง: ${j.path.map((s) => bookingStatusLabel[s]).join(' → ')}`}
      >
        <defs>
          <marker
            id='jr-arrow'
            viewBox='0 0 10 10'
            refX='8'
            refY='5'
            markerWidth='6'
            markerHeight='6'
            orient='auto-start-reverse'
          >
            <path d='M0,0 L10,5 L0,10 z' className='fill-foreground' />
          </marker>
          <marker
            id='jr-arrow-faint'
            viewBox='0 0 10 10'
            refX='8'
            refY='5'
            markerWidth='6'
            markerHeight='6'
            orient='auto-start-reverse'
          >
            <path d='M0,0 L10,5 L0,10 z' className='fill-muted-foreground/40' />
          </marker>
        </defs>

        {/* start dot */}
        <circle
          cx='8'
          cy={center('pending_payment').y}
          r='5'
          className='fill-foreground'
        />
        <line
          x1='13'
          y1={center('pending_payment').y}
          x2={NODES.pending_payment.x - 3}
          y2={center('pending_payment').y}
          className='stroke-foreground'
          strokeWidth='1.5'
          markerEnd='url(#jr-arrow)'
        />

        {faint.map(([f, t]) => (
          <path
            key={`${f}>${t}`}
            d={arrowPath(f, t)}
            fill='none'
            className='stroke-muted-foreground/40'
            strokeWidth='1'
            strokeDasharray='3 3'
            markerEnd='url(#jr-arrow-faint)'
          />
        ))}

        {[...moveKeys.entries()].map(([k, steps]) => {
          const [f, t] = k.split('>') as [BookingStatus, BookingStatus]
          const d = arrowPath(f, t)
          return (
            <g key={k}>
              <path
                d={d}
                fill='none'
                className='stroke-foreground'
                strokeWidth='1.75'
                markerEnd='url(#jr-arrow)'
              >
                <title>
                  {bookingStatusLabel[f]} → {bookingStatusLabel[t]}
                </title>
              </path>
              <StepNumber d={d} label={steps.join(',')} />
            </g>
          )
        })}

        {(Object.keys(NODES) as BookingStatus[]).map((s) => {
          const n = NODES[s]
          const on = visited.has(s)
          const now = s === current
          return (
            <g key={s}>
              {now && (
                <rect
                  x={n.x - 4}
                  y={n.y - 4}
                  width={W + 8}
                  height={H + 8}
                  rx='10'
                  fill='none'
                  className='stroke-foreground'
                  strokeWidth='1.5'
                  strokeDasharray='4 2'
                />
              )}
              <rect
                x={n.x}
                y={n.y}
                width={W}
                height={H}
                rx='7'
                strokeWidth={on ? 1.5 : 1}
                strokeDasharray={on ? undefined : '3 3'}
                className={
                  on ? TONE[s] : 'fill-transparent stroke-muted-foreground/40'
                }
              />
              <text
                x={n.x + W / 2}
                y={n.y + H / 2}
                textAnchor='middle'
                dominantBaseline='central'
                fontSize='12.5'
                fontWeight={now ? 700 : on ? 500 : 400}
                className={on ? 'fill-foreground' : 'fill-muted-foreground/60'}
              >
                {bookingStatusLabel[s]}
              </text>
              {now && (
                <text
                  x={n.x + W / 2}
                  y={n.y - 9}
                  textAnchor='middle'
                  fontSize='10.5'
                  className='fill-muted-foreground'
                >
                  ตอนนี้
                </text>
              )}
            </g>
          )
        })}
      </svg>

      <div className='flex flex-wrap items-center gap-1 text-xs'>
        {j.path.map((st, i) => (
          <span key={i} className='flex items-center gap-1'>
            {i > 0 && <span className='text-muted-foreground'>→</span>}
            <StatusBadge status={st} label={bookingStatusLabel[st]} />
          </span>
        ))}
      </div>

      <Collapsible>
        <CollapsibleTrigger className='group flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'>
          <ChevronDown className='size-4 transition-transform group-data-[state=open]:rotate-180' />
          ลำดับเหตุการณ์ ({j.events.length})
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ol className='ms-2 mt-3 grid gap-3 border-s ps-4'>
            {j.events.map((e, i) => (
              <TimelineItem key={i} e={e} step={steps[i]} />
            ))}
          </ol>
          <p className='mt-3 text-xs text-muted-foreground'>
            สร้างจากสลิป รายการเงิน และเวลาที่บันทึกไว้ เวลาที่มี ≈
            คือเวลาแก้ไขล่าสุดของการจอง ตัวเลขตรงกับเลขบนลูกศร
          </p>
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}

/** A small numbered pill halfway along an arrow: which step(s) took it. */
function StepNumber({ d, label }: { d: string; label: string }) {
  // the control point of the quadratic sits beside the curve's middle
  const m =
    /M([\d.-]+),([\d.-]+) Q([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)/.exec(d)
  if (!m) return null
  const [x0, y0, cx, cy, x1, y1] = m.slice(1).map(Number)
  const x = 0.25 * x0 + 0.5 * cx + 0.25 * x1
  const y = 0.25 * y0 + 0.5 * cy + 0.25 * y1
  return (
    <g>
      <rect
        x={x - 7.5 - (label.length - 1) * 2.8}
        y={y - 7.5}
        width={15 + (label.length - 1) * 5.6}
        height='15'
        rx='7.5'
        className='fill-background stroke-foreground'
        strokeWidth='1'
      />
      <text
        x={x}
        y={y}
        textAnchor='middle'
        dominantBaseline='central'
        fontSize='9.5'
        fontWeight='600'
        className='fill-foreground'
      >
        {label}
      </text>
    </g>
  )
}

function TimelineItem({ e, step }: { e: JourneyEvent; step: number }) {
  return (
    <li className='relative text-sm'>
      <span
        className={cn(
          'absolute -start-[1.3rem] top-1.5 size-2.5 rounded-full border-2 border-background',
          e.to
            ? 'bg-foreground'
            : e.tone === 'good'
              ? 'bg-emerald-500'
              : e.tone === 'bad'
                ? 'bg-red-500'
                : 'bg-muted-foreground/50'
        )}
      />
      <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
        <span className={cn(e.to && 'font-medium')}>{e.title}</span>
        {step > 0 && (
          <span className='inline-flex h-4 min-w-4 items-center justify-center rounded-full border px-1 text-[10px] font-semibold tabular-nums'>
            {step}
          </span>
        )}
        {e.to && (
          <StatusBadge status={e.to} label={`→ ${bookingStatusLabel[e.to]}`} />
        )}
      </div>
      {e.detail && (
        <div className='text-xs break-words text-muted-foreground'>
          {e.detail}
        </div>
      )}
      <div className='text-xs text-muted-foreground tabular-nums'>
        {e.approx && '≈ '}
        {format(new Date(e.at), 'd MMM yyyy HH:mm')}
      </div>
    </li>
  )
}
