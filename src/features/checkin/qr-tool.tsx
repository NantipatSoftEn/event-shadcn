import { useEffect, useState } from 'react'
import { zipSync } from 'fflate'
import { ArrowLeft, Download, Loader2, Maximize2, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { shareOrDownload } from '@/features/booking/components/plan-image'
import { qrCardPng, qrDataUrl, safeName } from './qr'
import { type CheckinRow, matches } from './rows'
import { ShopLogo } from './shop-logo'

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    a.remove()
    URL.revokeObjectURL(url)
  }, 60_000)
}

const cardOf = (r: CheckinRow) =>
  qrCardPng({
    token: r.booking.checkin_token,
    name: r.name,
    codes: r.codesText,
    bookingNo: r.booking.booking_no,
  })

function QrImage({ token, size }: { token: string; size: number }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    qrDataUrl(token, size * 2).then((u) => live && setSrc(u))
    return () => {
      live = false
    }
  }, [token, size])
  return src ? (
    <img
      src={src}
      alt='QR เช็คอิน'
      width={size}
      height={size}
      className='rounded border bg-white'
      style={{ width: size, height: size }}
    />
  ) : (
    <div
      className='rounded border bg-white'
      style={{ width: size, height: size }}
    />
  )
}

/**
 * "QR ร้านค้า" (Army 2026-12-21): every confirmed shop's check-in QR, to show big on screen for a
 * test scan, download one as a picture (send by LINE), or download all as a zip.
 */
export function QrToolDialog({
  open,
  onOpenChange,
  rows,
  logoUrl,
  eventSlug,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  rows: CheckinRow[]
  logoUrl: (r: CheckinRow) => string | undefined
  eventSlug: string
}) {
  const [q, setQ] = useState('')
  const [big, setBig] = useState<CheckinRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const shown = rows.filter((r) => matches(r, q))

  const one = async (r: CheckinRow) => {
    setBusy(r.booking.id)
    try {
      await shareOrDownload(
        await cardOf(r),
        `checkin-qr-${safeName(r.booking.booking_no)}.png`
      )
    } catch {
      toast.error('ทำรูป QR ไม่สำเร็จ')
    } finally {
      setBusy(null)
    }
  }

  const all = async () => {
    setBusy('zip')
    try {
      const files: Record<string, Uint8Array> = {}
      for (const r of rows) {
        let name = `${String(r.no).padStart(3, '0')} ${safeName(r.codesText)} ${safeName(r.name)}.png`
        if (files[name])
          name = name.replace('.png', ` ${r.booking.booking_no}.png`)
        files[name] = new Uint8Array(await (await cardOf(r)).arrayBuffer())
      }
      const zip = zipSync(files, { level: 0 })
      download(
        new Blob([zip as BlobPart], { type: 'application/zip' }),
        `checkin-qr-${eventSlug.replace(/[^a-z0-9-]+/gi, '-') || 'event'}.zip`
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ทำไฟล์ QR ไม่สำเร็จ')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (!o) setBig(null)
      }}
    >
      <DialogContent className='max-h-[92dvh] overflow-y-auto sm:max-w-2xl'>
        {big ? (
          <>
            <DialogHeader className='text-start'>
              <DialogTitle>{big.name}</DialogTitle>
              <DialogDescription>
                {big.codesText || '-'} · {big.booking.booking_no} ·
                ใช้มือถืออีกเครื่องกด "สแกน QR" ส่องหน้าจอนี้เพื่อทดลองได้
              </DialogDescription>
            </DialogHeader>
            <div className='flex justify-center'>
              <QrImage token={big.booking.checkin_token} size={320} />
            </div>
            <div className='flex flex-wrap justify-between gap-2'>
              <Button variant='outline' onClick={() => setBig(null)}>
                <ArrowLeft /> กลับไปรายชื่อร้าน
              </Button>
              <Button disabled={!!busy} onClick={() => one(big)}>
                {busy === big.booking.id ? (
                  <Loader2 className='animate-spin' />
                ) : (
                  <Download />
                )}
                โหลดรูป QR
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className='text-start'>
              <DialogTitle>QR ร้านค้า ({rows.length} ร้าน)</DialogTitle>
              <DialogDescription>
                ทุกร้านที่ยืนยันแล้วมี QR ของตัวเอง ร้านที่ยืนยันหลังจากนี้จะได้
                QR ในเมลยืนยันการจองอัตโนมัติ ร้านเก่าโหลดรูปส่งทาง LINE
                ได้จากที่นี่
              </DialogDescription>
            </DialogHeader>
            <div className='flex flex-wrap items-center gap-2'>
              <div className='relative min-w-0 flex-1'>
                <Search className='absolute start-2.5 top-2.5 size-4 text-muted-foreground' />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder='ค้นหาร้าน เลขโต๊ะ'
                  className='h-9 ps-8'
                />
              </div>
              <Button disabled={!rows.length || !!busy} onClick={all}>
                {busy === 'zip' ? (
                  <Loader2 className='animate-spin' />
                ) : (
                  <Download />
                )}
                โหลดทุกร้าน (zip)
              </Button>
            </div>
            <div className='grid gap-2 sm:grid-cols-2'>
              {shown.map((r) => (
                <div
                  key={r.booking.id}
                  className='flex items-center gap-3 rounded-lg border p-2'
                >
                  <button
                    type='button'
                    onClick={() => setBig(r)}
                    className='shrink-0'
                    aria-label={`ดู QR ${r.name} ขนาดใหญ่`}
                  >
                    <QrImage token={r.booking.checkin_token} size={72} />
                  </button>
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center gap-2'>
                      <ShopLogo
                        url={logoUrl(r)}
                        name={r.name}
                        className='size-6'
                      />
                      <span className='truncate font-semibold'>{r.name}</span>
                    </div>
                    <div className='text-xs font-bold text-red-700 dark:text-red-400'>
                      {r.codesText || '-'}
                    </div>
                    <div className='mt-1 flex gap-1'>
                      <Button
                        size='sm'
                        variant='outline'
                        className='h-7 px-2'
                        onClick={() => setBig(r)}
                      >
                        <Maximize2 /> ขยาย
                      </Button>
                      <Button
                        size='sm'
                        variant='outline'
                        className='h-7 px-2'
                        disabled={!!busy}
                        onClick={() => one(r)}
                      >
                        {busy === r.booking.id ? (
                          <Loader2 className='animate-spin' />
                        ) : (
                          <Download />
                        )}
                        โหลด
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {!shown.length && (
                <p className='text-sm text-muted-foreground'>
                  ไม่พบร้านที่ค้นหา
                </p>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
