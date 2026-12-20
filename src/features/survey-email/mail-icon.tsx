import { MailCheck } from 'lucide-react'
import { useSurveyMailLines } from './mail-lines'

/** Small envelope beside the shop name once a survey link was emailed to the booking. */
export function SurveyMailIcon({ bookingId }: { bookingId: string }) {
  const lines = useSurveyMailLines().get(bookingId)
  if (!lines) return null
  const text = `ส่งแบบประเมินแล้ว\n${lines.join('\n')}`
  return (
    <span title={text} aria-label={text} className='inline-flex shrink-0'>
      <MailCheck className='size-4 text-sky-600 dark:text-sky-400' />
    </span>
  )
}
