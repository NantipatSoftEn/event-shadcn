import { AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Yellow alert banner at the top of the booking hero, set per event in the back office.
 * First line of the text = big bold heading, further lines = smaller details.
 */
export function EventAlertBanner({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (!lines.length) return null
  const [heading, ...details] = lines
  return (
    <div
      role='alert'
      className={cn(
        'flex max-w-3xl items-start gap-2.5 rounded-xl border-2 border-amber-500 bg-amber-300 px-3.5 py-2.5 text-neutral-950 shadow-sm',
        className
      )}
    >
      <AlertTriangle className='mt-0.5 size-5 shrink-0' strokeWidth={2.5} />
      <div className='min-w-0'>
        <p className='text-base leading-snug font-extrabold break-words sm:text-lg'>
          {heading}
        </p>
        {details.map((d, i) => (
          <p
            key={i}
            className='mt-0.5 text-xs leading-snug font-semibold break-words sm:text-sm'
          >
            {d}
          </p>
        ))}
      </div>
    </div>
  )
}
