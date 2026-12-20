import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { th } from 'date-fns/locale'
import { ClipboardList, Loader2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { BookingWithDetails } from '@/features/events/data/types'
import { liveState } from '@/features/surveys/components/live-state'
import {
  BLOCK_LABEL,
  useSurveyCounts,
  useSurveys,
} from '@/features/surveys/data/api'
import {
  invitesByBooking,
  sendSurveyBatch,
  useRefreshAfterSend,
  useSurveyInvites,
} from './api'

const when = (iso: string) =>
  format(new Date(iso), 'd MMM yy HH:mm', { locale: th })

/** Booking sheet: send one booking a survey link (again), and see if it was sent / answered. */
export function SurveyEmailBox({
  booking: b,
}: {
  booking: BookingWithDetails
}) {
  const surveys = useSurveys()
  const counts = useSurveyCounts()
  const invites = useSurveyInvites()
  const refresh = useRefreshAfterSend()
  const mine = useMemo(
    () => (surveys.data ?? []).filter((s) => s.event_id === b.event_id),
    [surveys.data, b.event_id]
  )
  const [pick, setPick] = useState<string | null>(null)
  const survey =
    mine.find((s) => s.id === pick) ??
    mine.find((s) => s.status === 'open') ??
    mine[0]
  const [sending, setSending] = useState(false)

  if (!survey) return null
  const invite = invitesByBooking(invites.data)
    .get(b.id)
    ?.find((i) => i.survey_id === survey.id)
  const blocked = liveState(survey, counts.data?.get(survey.id) ?? 0)
  const canSend = b.status === 'confirmed' && !!b.email?.trim() && !blocked

  const send = async () => {
    setSending(true)
    try {
      const r = await sendSurveyBatch({
        surveyId: survey.id,
        bookingIds: [b.id],
        note: '',
        resend: true,
      })
      const x = r.results[0]
      if (x?.status === 'sent')
        toast.success(`ส่งแบบประเมินไปที่ ${b.email} แล้ว`)
      else if (x?.status === 'redirected')
        toast.info(`โหมดทดสอบ: ส่งไปที่ ${r.redirect_to} (ไม่นับว่าส่งแล้ว)`)
      else toast.error(x?.reason ?? 'ส่งไม่สำเร็จ')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'ส่งไม่สำเร็จ')
    } finally {
      setSending(false)
      refresh()
    }
  }

  return (
    <div className='grid gap-2 rounded-md border p-3 text-sm'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span className='flex items-center gap-1.5'>
          <ClipboardList className='size-4' />
          <span className='text-muted-foreground'>แบบประเมิน:</span>
          {invite?.responded_at ? (
            <span className='font-medium text-emerald-700 dark:text-emerald-400'>
              ตอบแล้ว {when(invite.responded_at)}
            </span>
          ) : invite?.sent_at ? (
            <span className='font-medium text-sky-700 dark:text-sky-400'>
              ส่งแล้วเมื่อ {when(invite.sent_at)}
              {invite.send_count > 1 && ` (${invite.send_count} ครั้ง)`}
            </span>
          ) : invite?.last_status === 'failed' ? (
            <span className='font-medium text-destructive'>ส่งไม่สำเร็จ</span>
          ) : (
            <span>ยังไม่ส่ง</span>
          )}
        </span>
        <Button
          size='sm'
          variant='outline'
          className='h-7'
          disabled={!canSend || sending}
          title={
            b.status !== 'confirmed'
              ? 'ส่งได้เฉพาะการจองที่ยืนยันแล้ว'
              : !b.email?.trim()
                ? 'การจองนี้ไม่มีอีเมล'
                : blocked
                  ? `แบบประเมิน${BLOCK_LABEL[blocked]}`
                  : undefined
          }
          onClick={() => void send()}
        >
          {sending ? <Loader2 className='animate-spin' /> : <Send />}
          {invite?.sent_at ? 'ส่งอีกครั้ง' : 'ส่งแบบประเมิน'}
        </Button>
      </div>
      {mine.length > 1 && (
        <Select value={survey.id} onValueChange={setPick}>
          <SelectTrigger size='sm' className='w-full'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {mine.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.title || 'ไม่มีชื่อ'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {mine.length === 1 && (
        <p className='text-xs text-muted-foreground'>{survey.title}</p>
      )}
      {invite?.last_status === 'failed' && invite.last_error && (
        <p className='text-destructive'>{invite.last_error}</p>
      )}
      {blocked && (
        <p className='text-xs text-amber-700 dark:text-amber-400'>
          แบบประเมิน{BLOCK_LABEL[blocked]} เปิดรับก่อนจึงส่งได้
        </p>
      )}
    </div>
  )
}
