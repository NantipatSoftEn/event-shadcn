import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ImageDown, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase, unwrap } from '@/lib/supabase'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { shareOrDownload } from '@/features/booking/components/plan-image'
import { AdminPage } from '@/features/events/components/admin-page'
import { useEvents, useLogoUrls } from '@/features/events/data/api'
import {
  codesLabel,
  type LineupBooking,
  type LineupCard,
  lineupCards,
} from './lineup'
import { CARD, renderLineupPng } from './render'

const COLUMNS = [4, 5, 6, 7, 8]

function useLineup(eventId: string | null) {
  return useQuery({
    queryKey: ['shop-lineup', eventId],
    enabled: !!eventId,
    staleTime: 30 * 1000,
    queryFn: async () =>
      lineupCards(
        unwrap(
          await supabase
            .from('bookings')
            .select(
              'id,booking_no,shop_name,customer_name,logo_path,booking_tables(table:tables(code))'
            )
            .eq('event_id', eventId!)
            .eq('status', 'confirmed')
        ) as unknown as LineupBooking[]
      ),
  })
}

/** Same look as the saved picture, at screen size. */
function PreviewCard({ card, url }: { card: LineupCard; url?: string }) {
  const [broken, setBroken] = useState(false)
  const { colors } = CARD
  return (
    <div
      className='flex flex-col overflow-hidden rounded-xl p-[3px]'
      style={{ background: colors.border }}
    >
      <div className='flex flex-1 flex-col overflow-hidden rounded-[10px] bg-white'>
        <div className='flex aspect-[292/272] items-center justify-center p-1'>
          {url && !broken ? (
            <img
              src={url}
              alt={card.name}
              loading='lazy'
              decoding='async'
              className='size-full object-contain'
              onError={() => setBroken(true)}
            />
          ) : (
            <span
              className='line-clamp-3 px-2 text-center text-sm font-bold break-all'
              style={{ color: colors.name }}
            >
              {card.name}
            </span>
          )}
        </div>
        <div
          className='truncate px-1 py-1 text-center text-[11px] font-extrabold sm:text-xs'
          style={{ background: colors.label, color: colors.labelText }}
        >
          {codesLabel(card.codes)}
        </div>
      </div>
    </div>
  )
}

export function ShopLineup() {
  const events = useEvents()
  const [picked, setEventId] = useState<string | null>(null)
  const [columns, setColumns] = useState(7)
  const [saving, setSaving] = useState(false)

  // start on the newest event
  const eventId = picked ?? events.data?.[0]?.id ?? null

  const event = events.data?.find((e) => e.id === eventId)
  const lineup = useLineup(eventId)
  const cards = useMemo(() => lineup.data ?? [], [lineup.data])
  const logos = useLogoUrls(
    cards.map((c) => c.logoPath).filter((p): p is string => !!p)
  )
  const noLogo = cards.filter((c) => !c.logoPath)
  const tables = cards.reduce((n, c) => n + c.codes.length, 0)

  const save = async () => {
    if (!event || !cards.length) return
    setSaving(true)
    try {
      const blob = await renderLineupPng(
        cards,
        logos.data ?? new Map(),
        columns
      )
      await shareOrDownload(blob, `${event.slug}-vendor-lineup.png`)
    } catch {
      toast.error('เซฟรูปไม่สำเร็จ ลองใหม่อีกครั้ง')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminPage
      title='สรุปร้านค้า'
      desc='โลโก้ร้านที่ยืนยันแล้วพร้อมเลขโต๊ะ เรียงตามเลขโต๊ะ · เซฟเป็นรูป PNG พื้นใส เอาไปวางบนโปสเตอร์ได้'
    >
      <div className='flex flex-wrap items-center gap-2'>
        <Select value={eventId ?? ''} onValueChange={setEventId}>
          <SelectTrigger size='sm' className='w-56'>
            <SelectValue placeholder='เลือกงาน' />
          </SelectTrigger>
          <SelectContent>
            {(events.data ?? []).map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={String(columns)}
          onValueChange={(v) => setColumns(Number(v))}
        >
          <SelectTrigger size='sm' className='w-32'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COLUMNS.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} คอลัมน์
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className='text-sm text-muted-foreground'>
          {cards.length.toLocaleString('th-TH')} ร้าน ·{' '}
          {tables.toLocaleString('th-TH')} โต๊ะ
        </span>
        <Button
          size='sm'
          className='ms-auto'
          onClick={save}
          disabled={saving || !cards.length || logos.isLoading}
        >
          {saving ? <Loader2 className='animate-spin' /> : <ImageDown />}
          เซฟเป็นรูป
        </Button>
      </div>

      {noLogo.length > 0 && (
        <Alert>
          <AlertTriangle />
          <AlertTitle>
            ยังไม่มีโลโก้ {noLogo.length.toLocaleString('th-TH')} ร้าน
            (ในรูปจะเป็นชื่อร้านแทน)
          </AlertTitle>
          <AlertDescription>
            {noLogo.map((c) => `${c.name} (${codesLabel(c.codes)})`).join(', ')}
          </AlertDescription>
        </Alert>
      )}

      {lineup.isLoading || events.isLoading ? (
        <Skeleton className='h-96 w-full' />
      ) : !cards.length ? (
        <div className='rounded-lg border border-dashed p-10 text-center text-muted-foreground'>
          ยังไม่มีร้านที่ยืนยันแล้วในงานนี้
        </div>
      ) : (
        <div
          className='overflow-x-auto rounded-lg border p-3 sm:p-4'
          // checkerboard = the saved picture has no background
          style={{
            backgroundImage:
              'repeating-conic-gradient(#e4e4e7 0 25%, #fafafa 0 50%)',
            backgroundSize: '20px 20px',
          }}
        >
          <div
            className='grid min-w-[560px] gap-2 sm:gap-3'
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
          >
            {cards.map((c) => (
              <PreviewCard
                key={c.id}
                card={c}
                url={c.logoPath ? logos.data?.get(c.logoPath) : undefined}
              />
            ))}
          </div>
        </div>
      )}
    </AdminPage>
  )
}
