import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Download, Loader2, QrCode } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { shareOrDownload } from '@/features/booking/components/plan-image'
import type { BookingWithDetails } from '@/features/events/data/types'
import { byCode } from '@/features/shop-lineup/lineup'
import { useCheckins } from './api'
import { dayShort, timeOf } from './days'
import { qrCardPng, qrDataUrl, safeName } from './qr'
import { codesText } from './rows'

/** Booking sheet: the shop's check-in QR (download as a picture to send by LINE) + its check-ins. */
export function CheckinQrBox({ booking: b }: { booking: BookingWithDetails }) {
  const token = b.checkin_token
  const [src, setSrc] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const checkins = useCheckins(b.event_id)
  useEffect(() => {
    if (!token) return
    let live = true
    qrDataUrl(token, 360).then((u) => live && setSrc(u))
    return () => {
      live = false
    }
  }, [token])

  if (!token) return null
  const name = b.shop_name?.trim() || b.customer_name
  const codes = codesText(
    b.booking_tables
      .map((t) => t.table?.code)
      .filter((c): c is string => !!c)
      .sort(byCode)
  )
  const mine = (checkins.data ?? [])
    .filter((c) => c.booking_id === b.id)
    .sort((x, y) => x.day.localeCompare(y.day))

  const save = async () => {
    setSaving(true)
    try {
      const png = await qrCardPng({
        token,
        name,
        codes,
        bookingNo: b.booking_no,
      })
      await shareOrDownload(png, `checkin-qr-${safeName(b.booking_no)}.png`)
    } catch {
      toast.error('ทำรูป QR ไม่สำเร็จ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className='grid gap-2 rounded-lg border p-3'>
      <h3 className='flex items-center gap-2 font-semibold'>
        <QrCode className='size-4' /> QR เช็คอินร้านค้า
      </h3>
      <div className='flex items-start gap-3'>
        {src ? (
          <img
            src={src}
            alt='QR เช็คอิน'
            className='size-28 rounded border bg-white'
          />
        ) : (
          <div className='size-28 rounded border' />
        )}
        <div className='grid gap-2 text-sm'>
          <p className='text-muted-foreground'>
            ร้านแสดง QR นี้ที่จุดลงทะเบียนวันงาน ทีมงานสแกนในเมนู{' '}
            <Link to='/admin/checkin' className='underline'>
              เช็คอินร้านค้า
            </Link>
            {b.status !== 'confirmed' && ' (ใช้ได้เมื่อการจองยืนยันแล้ว)'}
          </p>
          <Button
            size='sm'
            variant='outline'
            className='w-fit'
            disabled={saving}
            onClick={save}
          >
            {saving ? <Loader2 className='animate-spin' /> : <Download />}{' '}
            โหลดรูป QR
          </Button>
          {mine.length > 0 && (
            <ul className='text-xs'>
              {mine.map((c) => (
                <li
                  key={c.id}
                  className='text-emerald-700 dark:text-emerald-400'
                >
                  ✓ {dayShort(c.day)} {timeOf(c.checked_in_at)} น.
                  {c.registrant_name && ` · ${c.registrant_name}`}
                  {c.sign_received && ' · รับป้ายร้าน'}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
