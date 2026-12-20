import { useMemo } from 'react'
import { format } from 'date-fns'
import { th } from 'date-fns/locale'
import { useSurveys } from '@/features/surveys/data/api'
import { invitesByBooking, useSurveyInvites } from './api'

const when = (iso: string) =>
  format(new Date(iso), 'd MMM yy HH:mm', { locale: th })

/** booking id -> lines like "แบบประเมินร้านค้า · ส่ง 21 ธ.ค. 26 01:40 · ตอบแล้ว". */
export function useSurveyMailLines() {
  const invites = useSurveyInvites()
  const surveys = useSurveys()
  return useMemo(() => {
    const title = new Map((surveys.data ?? []).map((s) => [s.id, s.title]))
    const out = new Map<string, string[]>()
    for (const [id, list] of invitesByBooking(invites.data)) {
      const lines = list
        .filter((i) => i.sent_at)
        .map(
          (i) =>
            `${title.get(i.survey_id) || 'แบบประเมิน'} · ส่ง ${when(i.sent_at!)}${i.responded_at ? ' · ตอบแล้ว' : ''}`
        )
      if (lines.length) out.set(id, lines)
    }
    return out
  }, [invites.data, surveys.data])
}
