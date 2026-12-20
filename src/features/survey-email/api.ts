// Survey links by email (Army 2026-12-21): previews, test sends and real sends go through the
// send-booking-email function; who was sent / who answered is read from survey_invites.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Locale } from '@/lib/i18n/locales'
import { supabase, unwrap } from '@/lib/supabase'
import {
  call,
  type EmailLang,
  emailStatusKey,
  type SendResult,
} from '@/features/email-test/api'

export type SurveyInvite = {
  id: string
  survey_id: string
  email_key: string
  booking_ids: string[]
  shop_label: string | null
  last_status: 'sent' | 'failed' | 'redirected' | null
  last_error: string | null
  last_attempt_at: string | null
  sent_at: string | null
  send_count: number
  responded_at: string | null
}

export type SurveyEmailPreview = {
  lang?: Locale
  subject: string
  html: string
  text: string
  missing: string[]
  /** bookings in this email (same customer email in the event) */
  recipients?: number
}

export type SurveySendResult = {
  booking_id: string
  email_key: string | null
  status: 'sent' | 'failed' | 'redirected' | 'skipped'
  reason: string | null
}

export type SurveySendResponse = {
  results: SurveySendResult[]
  remaining: number
  redirect_to: string | null
}

const langBody = (lang: EmailLang) => (lang === 'booking' ? {} : { lang })

export const invitesKey = (surveyId?: string | null) =>
  ['survey-invites', surveyId ?? 'all'] as const

/** Invites of one survey, or of every survey (for the envelope icon in the bookings table). */
export function useSurveyInvites(surveyId?: string | null) {
  return useQuery({
    queryKey: invitesKey(surveyId),
    queryFn: async () => {
      let q = supabase
        .from('survey_invites')
        .select(
          'id, survey_id, email_key, booking_ids, shop_label, last_status, last_error, last_attempt_at, sent_at, send_count, responded_at'
        )
        .order('created_at', { ascending: true })
        .limit(5000)
      if (surveyId) q = q.eq('survey_id', surveyId)
      return unwrap(await q) as SurveyInvite[]
    },
    staleTime: 15 * 1000,
  })
}

/** booking id -> its invites (a booking is in an invite through its email group). */
export function invitesByBooking(invites: SurveyInvite[] | undefined) {
  const m = new Map<string, SurveyInvite[]>()
  for (const inv of invites ?? [])
    for (const id of inv.booking_ids) m.set(id, [...(m.get(id) ?? []), inv])
  return m
}

export function useSurveyEmailPreview(a: {
  surveyId: string | null
  bookingId: string | null
  lang: EmailLang
  note: string
  enabled?: boolean
}) {
  return useQuery({
    queryKey: ['survey-email-preview', a.surveyId, a.bookingId, a.lang, a.note],
    enabled: (a.enabled ?? true) && !!a.surveyId && !!a.bookingId,
    retry: false,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const p = await call<Partial<SurveyEmailPreview>>({
        action: 'survey_preview',
        survey_id: a.surveyId,
        booking_id: a.bookingId,
        note: a.note,
        ...langBody(a.lang),
      })
      return { ...p, missing: p.missing ?? [] } as SurveyEmailPreview
    },
  })
}

export function useSurveyTestEmail() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (a: {
      surveyId: string
      bookingId: string
      to: string
      lang: EmailLang
      note: string
    }) =>
      call<SendResult>({
        action: 'survey_test',
        survey_id: a.surveyId,
        booking_id: a.bookingId,
        to: a.to,
        note: a.note,
        ...langBody(a.lang),
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: emailStatusKey }),
  })
}

/** One batch (the dialog sends in batches to show progress). */
export function sendSurveyBatch(a: {
  surveyId: string
  bookingIds: string[]
  note: string
  resend: boolean
}) {
  return call<SurveySendResponse>({
    action: 'survey_send',
    survey_id: a.surveyId,
    booking_ids: a.bookingIds,
    note: a.note,
    resend: a.resend,
  })
}

/** After sends: invites, logs and quota. */
export function useRefreshAfterSend() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['survey-invites'] })
    qc.invalidateQueries({ queryKey: emailStatusKey })
  }
}
