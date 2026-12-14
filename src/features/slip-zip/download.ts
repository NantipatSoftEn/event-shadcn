import { zipSync } from 'fflate'
import { supabase, unwrap } from '@/lib/supabase'
import type { McEvent } from '@/features/events/data/types'
import { type ZipBooking, type ZipPayment, zipEntries } from './entries'

const CHUNK = 100

/** Build the event's slip zip in the browser and hand it to the user. Returns the file count. */
export async function downloadSlipZip(
  event: Pick<McEvent, 'id' | 'name' | 'slug'>,
  onProgress?: (done: number, total: number) => void
) {
  const bookings = unwrap(
    await supabase
      .from('bookings')
      .select('id,booking_no,shop_name,customer_name')
      .eq('event_id', event.id)
  ) as ZipBooking[]

  const payments: ZipPayment[] = []
  for (let i = 0; i < bookings.length; i += CHUNK) {
    const ids = bookings.slice(i, i + CHUNK).map((b) => b.id)
    const rows = unwrap(
      await supabase
        .from('booking_payments')
        .select(
          'id,booking_id,kind,amount,created_at,voids_id,image_path,slip:payment_slips(image_path)'
        )
        .in('booking_id', ids)
    ) as unknown as (Omit<ZipPayment, 'slip_path'> & {
      slip: { image_path: string } | null
    })[]
    for (const r of rows)
      payments.push({ ...r, slip_path: r.slip?.image_path ?? null })
  }

  const entries = zipEntries(bookings, payments)
  if (!entries.length) return 0

  const files: Record<string, Uint8Array> = {}
  let done = 0
  onProgress?.(0, entries.length)
  // a few at a time: fast, without opening a hundred downloads at once
  for (let i = 0; i < entries.length; i += 4) {
    await Promise.all(
      entries.slice(i, i + 4).map(async (e) => {
        const { data, error } = await supabase.storage
          .from('slips')
          .download(e.storagePath)
        if (error) throw new Error(`โหลด ${e.path} ไม่ได้: ${error.message}`)
        files[e.path] = new Uint8Array(await data.arrayBuffer())
        onProgress?.(++done, entries.length)
      })
    )
  }

  // pictures are already compressed: store them as they are
  const zip = zipSync(files, { level: 0 })
  const blob = new Blob([zip], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  // ASCII only: some browsers drop a non-ASCII download name
  a.download = `slips-${(event.slug || event.id).replace(/[^a-z0-9-]+/gi, '-')}.zip`
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 60_000)
  return entries.length
}
