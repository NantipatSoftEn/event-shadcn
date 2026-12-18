import { useEffect, useState } from 'react'
import { Copy, Download, ExternalLink } from 'lucide-react'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { liveState } from '../components/live-state'
import { BLOCK_LABEL, type Survey, surveyLink } from '../data/api'

/** Link, copy button and a QR code to download for printing at the venue. */
export function SharePanel({
  survey,
  responses,
}: {
  survey: Survey
  responses: number
}) {
  const link = surveyLink(survey.code)
  const [qr, setQr] = useState<string | null>(null)
  const state = liveState(survey, responses)

  useEffect(() => {
    let alive = true
    QRCode.toDataURL(link, {
      width: 1024,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null))
    return () => {
      alive = false
    }
  }, [link])

  const copy = () =>
    navigator.clipboard
      .writeText(link)
      .then(() => toast.success('คัดลอกลิงก์แล้ว'))
      .catch(() => toast.error('คัดลอกไม่ได้'))

  const download = () => {
    if (!qr) return
    const a = document.createElement('a')
    a.href = qr
    a.download = `qr-${(survey.title || 'survey').replace(/[\\/:*?"<>|\s]+/g, '-')}.png`
    a.click()
  }

  return (
    <div className='mx-auto grid w-full max-w-3xl gap-4'>
      {state && (
        <div className='rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100'>
          ตอนนี้ลิงก์ยังไม่รับคำตอบ: {BLOCK_LABEL[state]}
          {state === 'draft' &&
            ' (เปลี่ยนสถานะเป็น "เปิดรับ" ในแท็บตั้งค่า แล้วกดบันทึก)'}
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>ลิงก์แบบประเมิน</CardTitle>
          <CardDescription>
            ใครมีลิงก์ก็ตอบได้ ไม่ต้องเข้าสู่ระบบ
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-2 sm:flex-row'>
          <Input
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className='flex gap-2'>
            <Button onClick={copy}>
              <Copy /> คัดลอก
            </Button>
            <Button variant='outline' asChild>
              <a href={link} target='_blank' rel='noreferrer'>
                <ExternalLink /> เปิดดู
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>QR code</CardTitle>
          <CardDescription>
            ดาวน์โหลดเป็นรูป PNG ไปแปะหน้างานหรือใส่ในโพสต์
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col items-center gap-3 sm:flex-row sm:items-end'>
          {qr ? (
            <img
              src={qr}
              alt='QR code'
              className='size-56 rounded-lg border bg-white p-2'
            />
          ) : (
            <div className='size-56 rounded-lg border bg-muted' />
          )}
          <Button onClick={download} disabled={!qr}>
            <Download /> ดาวน์โหลด QR
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
