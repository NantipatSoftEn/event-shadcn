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
        'flex items-start gap-3 rounded-xl border-2 border-amber-500 bg-amber-300 px-4 py-3 text-neutral-950 shadow-sm sm:px-5 sm:py-4',
        className
      )}
    >
      <AlertTriangle
        className='mt-0.5 size-6 shrink-0 sm:size-7'
        strokeWidth={2.5}
      />
      <div className='min-w-0'>
        <p className='text-lg leading-snug font-extrabold break-words sm:text-2xl'>
          {heading}
        </p>
        {details.map((d, i) => (
          <p
            key={i}
            className='mt-1 text-sm leading-snug font-semibold break-words sm:text-base'
          >
            {d}
          </p>
        ))}
      </div>
    </div>
  )
}
