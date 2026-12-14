import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { McEvent } from '@/features/events/data/types'
import { downloadSlipZip } from './download'

/** Download one event's slips as a zip: a folder per shop. */
export function SlipZipButton({
  event,
  size = 'sm',
}: {
  event: Pick<McEvent, 'id' | 'name' | 'slug'>
  size?: 'sm' | 'default'
}) {
  const [progress, setProgress] = useState<string | null>(null)

  const run = async () => {
    setProgress('กำลังเตรียม…')
    try {
      const n = await downloadSlipZip(event, (d, t) => setProgress(`${d}/${t}`))
      if (n === 0) toast.info('งานนี้ยังไม่มีสลิปที่ผ่าน')
      else toast.success(`ดาวน์โหลดสลิป ${n} ไฟล์แล้ว`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ดาวน์โหลดไม่สำเร็จ')
    } finally {
      setProgress(null)
    }
  }

  return (
    <Button
      size={size}
      variant='outline'
      onClick={run}
      disabled={progress != null}
      title='ไฟล์ zip แยกโฟลเดอร์ตามร้าน ใส่สลิปที่ผ่านและสลิปคืนเงิน'
    >
      {progress != null ? <Loader2 className='animate-spin' /> : <Download />}
      {progress != null ? `โหลดสลิป ${progress}` : 'โหลดสลิป (zip)'}
    </Button>
  )
}
