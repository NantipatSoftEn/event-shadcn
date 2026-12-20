import { useState } from 'react'
import { cn } from '@/lib/utils'

/** Shop logo, or the first letter of the name when there is none (or it fails to load). */
export function ShopLogo({
  url,
  name,
  className,
}: {
  url?: string
  name: string
  className?: string
}) {
  const [broken, setBroken] = useState(false)
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-white',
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
        <span className='text-sm font-bold text-zinc-500'>
          {[...name.trim()][0] ?? '?'}
        </span>
      )}
    </div>
  )
}
