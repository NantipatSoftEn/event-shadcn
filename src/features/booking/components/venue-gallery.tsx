import { useState } from 'react'
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'

type Props = { photos: string[]; venue: string | null }

/** Venue photos on the booking page: a strip of up to 5, tap one to view it large. */
export function VenueGallery({ photos, venue }: Props) {
  const [open, setOpen] = useState<number | null>(null)
  const { t } = useI18n()
  if (!photos.length) return null
  const go = (d: -1 | 1) =>
    setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length))

  return (
    <section className='grid gap-3'>
      <h2 className='flex items-center gap-2 text-lg font-semibold'>
        <MapPin className='size-5' /> {t('venue.title')}
        {venue && (
          <span className='font-normal text-muted-foreground'>· {venue}</span>
        )}
      </h2>
      <div className='grid grid-cols-2 gap-2 sm:h-80 sm:grid-cols-4 sm:grid-rows-2'>
        {photos.map((url, i) => (
          <Thumb
            key={url}
            url={url}
            index={i}
            onOpen={setOpen}
            className={cellClass(i, photos.length)}
          />
        ))}
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className='max-w-4xl p-2 sm:max-w-4xl'>
          <DialogTitle className='sr-only'>
            {t('venue.dialogTitle')}
          </DialogTitle>
          <DialogDescription className='sr-only'>
            {t('venue.photoOf', { i: (open ?? 0) + 1, n: photos.length })}
          </DialogDescription>
          {open !== null && (
            <div className='relative'>
              <img
                src={photos[open]}
                alt={t('venue.photoAlt', { i: open + 1 })}
                className='max-h-[80svh] w-full rounded-md object-contain'
              />
              {photos.length > 1 && (
                <>
                  <Button
                    size='icon'
                    variant='secondary'
                    aria-label={t('venue.prev')}
                    className='absolute top-1/2 left-2 -translate-y-1/2 rounded-full'
                    onClick={() => go(-1)}
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    size='icon'
                    variant='secondary'
                    aria-label={t('venue.next')}
                    className='absolute top-1/2 right-2 -translate-y-1/2 rounded-full'
                    onClick={() => go(1)}
                  >
                    <ChevronRight />
                  </Button>
                  <span className='absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-background/80 px-2 py-0.5 text-xs tabular-nums'>
                    {open + 1} / {photos.length}
                  </span>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}

function Thumb({
  url,
  index,
  onOpen,
  className,
}: {
  url: string
  index: number
  onOpen: (i: number) => void
  className?: string
}) {
  const { t } = useI18n()
  return (
    <button
      type='button'
      onClick={() => onOpen(index)}
      className={cn(
        'overflow-hidden rounded-xl border bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        className
      )}
    >
      <img
        src={url}
        alt={t('venue.photoAlt', { i: index + 1 })}
        loading='lazy'
        className='size-full object-cover transition-transform duration-300 hover:scale-105'
      />
    </button>
  )
}

/**
 * Mosaic cell sizes on wide screens: the first photo takes the left half,
 * the others fill a 2 x 2 block on the right without leaving gaps.
 * On phones the first photo is full width and the rest sit two per row.
 */
function cellClass(i: number, n: number) {
  if (n === 1)
    return 'col-span-2 aspect-video sm:col-span-4 sm:row-span-2 sm:aspect-auto'
  if (i === 0) return 'col-span-2 aspect-video sm:row-span-2 sm:aspect-auto'
  const rest = n - 1
  const last = i === n - 1
  const wide =
    rest === 1
      ? 'sm:col-span-2 sm:row-span-2'
      : rest === 2 || (rest === 3 && last)
        ? 'sm:col-span-2'
        : ''
  const phoneWide = rest % 2 === 1 && last ? 'col-span-2' : ''
  return cn('aspect-[4/3] sm:aspect-auto', wide, phoneWide)
}
