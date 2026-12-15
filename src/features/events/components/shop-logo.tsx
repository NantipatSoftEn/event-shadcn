import { useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * A shop's logo in a small circle, beside its name in lists. No logo (or it
 * failed to load): the first letter of the name instead.
 */
export function ShopLogo({
  url,
  name,
  className,
}: {
  url?: string | null
  name: string
  /** size, e.g. 'size-8' (default) */
  className?: string
}) {
  const [broken, setBroken] = useState(false)
  // Thai leading vowels (เ แ โ ใ ไ) are not a good initial: skip them
  const letter =
    [...name.trim().replace(/^[เแโใไ]/, '')][0]?.toUpperCase() ?? '?'
  return (
    <span
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-white text-xs font-semibold text-muted-foreground dark:bg-muted',
        className
      )}
    >
      {url && !broken ? (
        <img
          src={url}
          alt=''
          loading='lazy'
          decoding='async'
          className='size-full object-contain'
          onError={() => setBroken(true)}
        />
      ) : (
        letter
      )}
    </span>
  )
}
