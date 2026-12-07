import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { agoText } from '../last-updated'

function useTick(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

/**
 * Shows when the seat map last got fresh data, with a pulsing green dot while
 * the live channel is connected, so customers can see the plan is real-time.
 */
export function LastUpdated({
  at,
  connected,
  className,
}: {
  /** ms timestamp of the last time the tables were loaded */
  at: number
  connected: boolean
  className?: string
}) {
  const now = useTick(1000)
  const { t } = useI18n()
  // flash briefly each time new data arrives
  const [flash, setFlash] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (!at) return
    if (first.current) {
      first.current = false
      return
    }
    setFlash(true)
    const id = setTimeout(() => setFlash(false), 1200)
    return () => clearTimeout(id)
  }, [at])

  if (!at) return null
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors duration-500',
        flash && 'border-emerald-500/60 bg-emerald-500/10',
        className
      )}
      role='status'
      aria-live='polite'
    >
      <span className='relative flex size-2'>
        {connected && (
          <span className='absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-75' />
        )}
        <span
          className={cn(
            'relative inline-flex size-2 rounded-full',
            connected ? 'bg-emerald-500' : 'bg-amber-500'
          )}
        />
      </span>
      <span
        className={cn(
          'font-semibold',
          connected
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-amber-600 dark:text-amber-400'
        )}
      >
        {connected ? t('live.realtime') : t('live.connecting')}
      </span>
      <span>
        {t('live.updated')}{' '}
        <time
          dateTime={new Date(at).toISOString()}
          title={format(at, 'HH:mm:ss')}
          className='font-medium text-foreground'
        >
          {agoText(at, now, t)}
        </time>
      </span>
    </div>
  )
}
