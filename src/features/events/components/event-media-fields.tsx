import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  MAX_EVENT_IMAGE_MB,
  MAX_VENUE_PHOTOS,
  uploadEventImage,
} from '../data/api'

type Props = {
  eventId?: string
  logoUrl: string
  venuePhotos: string[]
  onLogoChange: (url: string) => void
  onVenuePhotosChange: (urls: string[]) => void
  /** true while a file is uploading, so the form can hold its save button */
  onBusyChange?: (busy: boolean) => void
}

/** Back office: event logo + up to 5 venue photos, uploaded straight to storage. */
export function EventMediaFields({
  eventId,
  logoUrl,
  venuePhotos,
  onLogoChange,
  onVenuePhotosChange,
  onBusyChange,
}: Props) {
  const logoInput = useRef<HTMLInputElement>(null)
  const venueInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'logo' | 'venue' | null>(null)

  const run = async (kind: 'logo' | 'venue', job: () => Promise<void>) => {
    setBusy(kind)
    onBusyChange?.(true)
    try {
      await job()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'อัปโหลดไม่สำเร็จ')
    } finally {
      setBusy(null)
      onBusyChange?.(false)
    }
  }

  const pickLogo = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    run('logo', async () => {
      onLogoChange(await uploadEventImage(eventId, 'logo', file))
    })
  }

  const pickVenue = (files: FileList | null) => {
    if (!files?.length) return
    const room = MAX_VENUE_PHOTOS - venuePhotos.length
    const list = [...files].slice(0, room)
    if (files.length > room)
      toast.info(`ใส่รูปสถานที่ได้สูงสุด ${MAX_VENUE_PHOTOS} รูป`)
    if (!list.length) return
    run('venue', async () => {
      const added: string[] = []
      for (const f of list)
        added.push(await uploadEventImage(eventId, 'venue', f))
      onVenuePhotosChange([...venuePhotos, ...added])
    })
  }

  const move = (i: number, d: -1 | 1) => {
    const n = [...venuePhotos]
    ;[n[i], n[i + d]] = [n[i + d], n[i]]
    onVenuePhotosChange(n)
  }

  const full = venuePhotos.length >= MAX_VENUE_PHOTOS

  return (
    <div className='grid gap-4 rounded-lg border p-3'>
      <div>
        <p className='text-sm font-medium'>โลโก้งาน และรูปสถานที่</p>
        <p className='text-xs text-muted-foreground'>
          แสดงบนหน้าจอง · รูปละไม่เกิน {MAX_EVENT_IMAGE_MB} MB ·
          กดบันทึกเพื่อใช้รูปที่เปลี่ยน
        </p>
      </div>

      {/* logo */}
      <div className='flex items-center gap-3'>
        <div className='flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40'>
          {logoUrl ? (
            <img
              src={logoUrl}
              alt='โลโก้งาน'
              className='size-full object-contain'
            />
          ) : (
            <ImagePlus className='size-6 text-muted-foreground' />
          )}
        </div>
        <div className='grid gap-1.5'>
          <span className='text-sm'>โลโก้งาน</span>
          <div className='flex gap-2'>
            <Button
              type='button'
              size='sm'
              variant='outline'
              disabled={busy !== null}
              onClick={() => logoInput.current?.click()}
            >
              {busy === 'logo' ? (
                <Loader2 className='animate-spin' />
              ) : (
                <ImagePlus />
              )}
              {logoUrl ? 'เปลี่ยนโลโก้' : 'อัปโหลดโลโก้'}
            </Button>
            {logoUrl && (
              <Button
                type='button'
                size='sm'
                variant='ghost'
                disabled={busy !== null}
                onClick={() => onLogoChange('')}
              >
                ลบ
              </Button>
            )}
          </div>
        </div>
        <input
          ref={logoInput}
          type='file'
          accept='image/*'
          hidden
          onChange={(e) => {
            pickLogo(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {/* venue photos */}
      <div className='grid gap-2'>
        <div className='flex items-center justify-between'>
          <span className='text-sm'>
            รูปสถานที่จัดงาน ({venuePhotos.length}/{MAX_VENUE_PHOTOS})
          </span>
        </div>
        <div className='grid grid-cols-3 gap-2 sm:grid-cols-5'>
          {venuePhotos.map((url, i) => (
            <div
              key={url}
              className='group relative aspect-square overflow-hidden rounded-md border'
            >
              <img
                src={url}
                alt={`รูปสถานที่ ${i + 1}`}
                className='size-full object-cover'
              />
              <button
                type='button'
                aria-label='ลบรูปนี้'
                className='absolute top-1 right-1 rounded-full bg-background/90 p-0.5 shadow'
                onClick={() =>
                  onVenuePhotosChange(venuePhotos.filter((_, j) => j !== i))
                }
              >
                <X className='size-3.5' />
              </button>
              <div className='absolute inset-x-1 bottom-1 flex justify-between'>
                <button
                  type='button'
                  aria-label='เลื่อนไปซ้าย'
                  disabled={i === 0}
                  className='rounded-full bg-background/90 p-0.5 shadow disabled:invisible'
                  onClick={() => move(i, -1)}
                >
                  <ArrowLeft className='size-3.5' />
                </button>
                <button
                  type='button'
                  aria-label='เลื่อนไปขวา'
                  disabled={i === venuePhotos.length - 1}
                  className='rounded-full bg-background/90 p-0.5 shadow disabled:invisible'
                  onClick={() => move(i, 1)}
                >
                  <ArrowRight className='size-3.5' />
                </button>
              </div>
            </div>
          ))}
          {!full && (
            <button
              type='button'
              disabled={busy !== null}
              onClick={() => venueInput.current?.click()}
              className='flex aspect-square flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground hover:bg-muted/50 disabled:opacity-60'
            >
              {busy === 'venue' ? (
                <Loader2 className='size-5 animate-spin' />
              ) : (
                <ImagePlus className='size-5' />
              )}
              เพิ่มรูป
            </button>
          )}
        </div>
        <input
          ref={venueInput}
          type='file'
          accept='image/*'
          multiple
          hidden
          onChange={(e) => {
            pickVenue(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
    </div>
  )
}
