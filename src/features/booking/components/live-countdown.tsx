import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { th } from 'date-fns/locale'
import { cn } from '@/lib/utils'
import { DEFAULT_COUNTDOWN_LABEL } from '@/features/events/data/constants'
import { splitRemaining } from '../countdown'

function useNow(stopAt: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (now >= stopAt) return
    // tick on the second boundary so every visitor's clock flips together
    const id = setTimeout(() => setNow(Date.now()), 1000 - (Date.now() % 1000))
    return () => clearTimeout(id)
  }, [now, stopAt])
  return now
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Live countdown with a pulsing red "LIVE" dot, set per event in the back office. */
export function LiveCountdown({
  at,
  label,
  className,
}: {
  at: string
  label?: string | null
  className?: string
}) {
  const target = new Date(at).getTime()
  const now = useNow(target)
  if (Number.isNaN(target)) return null
  const r = splitRemaining(target, now)
  const units = [
    { v: r.days, l: 'วัน' },
    { v: r.hours, l: 'ชั่วโมง' },
    { v: r.minutes, l: 'นาที' },
    { v: r.seconds, l: 'วินาที' },
  ]

  return (
    <div
      className={cn(
        'inline-flex flex-col gap-2 rounded-xl border bg-background/80 p-3 shadow-sm sm:p-4',
        className
      )}
      role='timer'
      aria-live='off'
    >
      <div className='flex items-center justify-between gap-3'>
        <p className='text-sm font-medium'>
          {label || DEFAULT_COUNTDOWN_LABEL}
        </p>
        {r.done ? (
          <span className='rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground'>
            หมดเวลาแล้ว
          </span>
        ) : (
          <span className='inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-bold tracking-wider text-red-600 dark:text-red-400'>
            <span className='relative flex size-2'>
              <span className='absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-75' />
              <span className='relative inline-flex size-2 rounded-full bg-red-500' />
            </span>
            LIVE
          </span>
        )}
      </div>
      <div className='flex gap-2'>
        {units.map((u) => (
          <div
            key={u.l}
            className={cn(
              'grid min-w-14 place-items-center rounded-lg bg-primary/5 px-2 py-1.5',
              r.done && 'opacity-50'
            )}
          >
            <span className='text-2xl font-extrabold tabular-nums sm:text-3xl'>
              {u.l === 'วัน' ? u.v : pad(u.v)}
            </span>
            <span className='text-[11px] text-muted-foreground'>{u.l}</span>
          </div>
        ))}
      </div>
      <p className='text-xs text-muted-foreground'>
        ถึง {format(new Date(target), 'd MMM yyyy · HH:mm น.', { locale: th })}
      </p>
    </div>
  )
}
