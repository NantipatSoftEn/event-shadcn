import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useEvents } from '@/features/events/data/api'
import { type Survey, useCopySurvey } from '../data/api'

/** Copy a survey's questions and look to this or another event, as a new draft with a new link. */
export function CopySurveyDialog({
  survey,
  onOpenChange,
}: {
  survey: Survey | null
  onOpenChange: (o: boolean) => void
}) {
  const events = useEvents()
  const copy = useCopySurvey()
  const navigate = useNavigate()
  const [eventId, setEventId] = useState<string>()
  const target = eventId ?? survey?.event_id

  return (
    <Dialog open={!!survey} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>คัดลอกแบบประเมิน</DialogTitle>
          <DialogDescription>
            ได้คำถาม หน้า เงื่อนไข และหน้าตาเหมือนเดิมทั้งหมด
            เป็นแบบร่างใหม่พร้อมลิงก์ใหม่ ไม่เอาคำตอบเดิมไปด้วย
          </DialogDescription>
        </DialogHeader>
        <div className='space-y-1.5'>
          <Label>คัดลอกไปที่งาน</Label>
          <Select value={target} onValueChange={setEventId}>
            <SelectTrigger className='w-full'>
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
        </div>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            ยกเลิก
          </Button>
          <Button
            disabled={!survey || !target || copy.isPending}
            onClick={() =>
              survey &&
              target &&
              copy.mutate(
                { from: survey, eventId: target },
                {
                  onSuccess: (s) => {
                    toast.success('คัดลอกแล้ว')
                    onOpenChange(false)
                    setEventId(undefined)
                    navigate({
                      to: '/admin/surveys/$surveyId',
                      params: { surveyId: s.id },
                    })
                  },
                  onError: (e) => toast.error(e.message),
                }
              )
            }
          >
            คัดลอก
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
