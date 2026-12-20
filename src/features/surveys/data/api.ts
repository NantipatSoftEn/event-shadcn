import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LONG_CACHE, shrinkImage } from '@/lib/shrink-image'
import { supabase, unwrap } from '@/lib/supabase'
import {
  type Answers,
  cloneDefinition,
  normalizeDefinition,
  type SurveyDefinition,
} from './schema'

export type SurveyStatus = 'draft' | 'open' | 'closed'

export type Survey = {
  id: string
  event_id: string
  code: string
  title: string
  description: string | null
  status: SurveyStatus
  opens_at: string | null
  closes_at: string | null
  max_responses: number | null
  one_per_device: boolean
  thank_you_text: string | null
  closed_text: string | null
  cover_url: string | null
  theme_color: string | null
  show_event_logo: boolean
  definition: SurveyDefinition
  created_at: string
  updated_at: string
}

export type SurveyResponse = {
  id: string
  survey_id: string
  created_at: string
  answers: Answers
  locale: string | null
  /** shop names + booths when answered through a shop's personal email link */
  shop?: string | null
}

export type BlockReason = 'draft' | 'closed' | 'not_yet' | 'ended' | 'full'

/** What the public page gets from get_public_survey. */
export type PublicSurvey = Pick<
  Survey,
  | 'id'
  | 'title'
  | 'description'
  | 'status'
  | 'opens_at'
  | 'closes_at'
  | 'one_per_device'
  | 'thank_you_text'
  | 'closed_text'
  | 'cover_url'
  | 'theme_color'
  | 'show_event_logo'
  | 'definition'
> & {
  blocked: BlockReason | null
  event_name: string | null
  event_logo_url: string | null
}

export const STATUS_LABEL: Record<SurveyStatus, string> = {
  draft: 'ร่าง',
  open: 'เปิดรับ',
  closed: 'ปิดรับ',
}

export const BLOCK_LABEL: Record<BlockReason, string> = {
  draft: 'ยังเป็นร่าง',
  closed: 'ปิดรับแล้ว',
  not_yet: 'ยังไม่ถึงเวลาเปิด',
  ended: 'หมดเวลาแล้ว',
  full: 'ครบจำนวนแล้ว',
}

export const surveyLink = (code: string) =>
  `${window.location.origin}/survey/${code}`

const qk = {
  list: ['surveys'] as const,
  one: (id: string) => ['surveys', id] as const,
  counts: ['survey-counts'] as const,
  responses: (id: string) => ['survey-responses', id] as const,
}

const fromRow = (row: Survey): Survey => ({
  ...row,
  definition: normalizeDefinition(row.definition),
})

// ---------------------------------------------------------------- back office

export function useSurveys() {
  return useQuery({
    queryKey: qk.list,
    queryFn: async () =>
      (
        unwrap(
          await supabase
            .from('surveys')
            .select('*')
            .order('created_at', { ascending: false })
        ) as Survey[]
      ).map(fromRow),
  })
}

export function useSurvey(id: string) {
  return useQuery({
    queryKey: qk.one(id),
    queryFn: async () =>
      fromRow(
        unwrap(
          await supabase.from('surveys').select('*').eq('id', id).single()
        ) as Survey
      ),
  })
}

export function useSurveyCounts() {
  return useQuery({
    queryKey: qk.counts,
    queryFn: async () => {
      const rows = unwrap(await supabase.rpc('survey_response_counts')) as {
        survey_id: string
        responses: number
        last_at: string | null
      }[]
      return new Map(rows.map((r) => [r.survey_id, Number(r.responses)]))
    },
  })
}

export type SurveyInput = Partial<
  Omit<Survey, 'id' | 'code' | 'created_at' | 'updated_at'>
> & { id?: string }

export function useSaveSurvey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: SurveyInput) => {
      const q = id
        ? supabase.from('surveys').update(input).eq('id', id)
        : supabase.from('surveys').insert(input)
      return fromRow(unwrap(await q.select().single()) as Survey)
    },
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: qk.list })
      qc.setQueryData(qk.one(s.id), s)
    },
  })
}

export function useCopySurvey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      from,
      eventId,
    }: {
      from: Survey
      eventId: string
    }) => {
      const input: SurveyInput = {
        event_id: eventId,
        title: `${from.title} (สำเนา)`,
        description: from.description,
        status: 'draft',
        one_per_device: from.one_per_device,
        max_responses: from.max_responses,
        thank_you_text: from.thank_you_text,
        closed_text: from.closed_text,
        cover_url: from.cover_url,
        theme_color: from.theme_color,
        show_event_logo: from.show_event_logo,
        definition: cloneDefinition(from.definition),
      }
      return fromRow(
        unwrap(
          await supabase.from('surveys').insert(input).select().single()
        ) as Survey
      )
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.list }),
  })
}

export function useDeleteSurvey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await removeFolder(id)
      unwrap(await supabase.from('surveys').delete().eq('id', id))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.list })
      qc.invalidateQueries({ queryKey: qk.counts })
    },
  })
}

/** Respondents' files of a survey (best effort: a leftover file only costs storage). */
async function removeFolder(surveyId: string) {
  const bucket = supabase.storage.from(UPLOAD_BUCKET)
  for (let i = 0; i < 20; i++) {
    const { data } = await bucket.list(surveyId, { limit: 1000 })
    if (!data?.length) return
    const { error } = await bucket.remove(
      data.map((f) => `${surveyId}/${f.name}`)
    )
    if (error) return
  }
}

/** Every answer of a survey, oldest first (fetched in pages of 1,000). */
export function useSurveyResponses(surveyId: string) {
  return useQuery({
    queryKey: qk.responses(surveyId),
    queryFn: async () => {
      const out: SurveyResponse[] = []
      for (let from = 0; ; from += 1000) {
        const page = unwrap(
          await supabase
            .from('survey_responses')
            .select(
              'id, survey_id, created_at, answers, locale, invite:survey_invites!survey_responses_invite_id_fkey(shop_label)'
            )
            .eq('survey_id', surveyId)
            .order('created_at', { ascending: true })
            .range(from, from + 999)
        ) as unknown as (SurveyResponse & {
          invite: { shop_label: string | null } | null
        })[]
        out.push(
          ...page.map(({ invite, ...r }) => ({
            ...r,
            shop: invite?.shop_label ?? null,
          }))
        )
        if (page.length < 1000) break
      }
      return out
    },
    staleTime: 30 * 1000,
  })
}

export function useDeleteResponse(surveyId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (r: { id: string; files: string[] }) => {
      if (r.files.length)
        await supabase.storage.from(UPLOAD_BUCKET).remove(r.files)
      unwrap(await supabase.from('survey_responses').delete().eq('id', r.id))
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.responses(surveyId) })
      qc.invalidateQueries({ queryKey: qk.counts })
    },
  })
}

/** Cover and question pictures: public event-media bucket, resized first. */
export async function uploadSurveyImage(
  surveyId: string,
  kind: 'cover' | 'question',
  file: File
) {
  if (!file.type.startsWith('image/')) throw new Error('ไฟล์ต้องเป็นรูปภาพ')
  if (file.size > 10 * 1024 * 1024) throw new Error('รูปต้องไม่เกิน 10 MB')
  file = await shrinkImage(file, { max: kind === 'cover' ? 1600 : 1200 })
  const ext = (file.name.split('.').pop() ?? 'png').toLowerCase()
  const path = `surveys/${surveyId}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage
    .from('event-media')
    .upload(path, file, { contentType: file.type, cacheControl: LONG_CACHE })
  if (error) throw new Error(error.message)
  return supabase.storage.from('event-media').getPublicUrl(path).data.publicUrl
}

/** Signed links (1 hour) for respondents' files. */
export async function signedUploadUrls(paths: string[]) {
  if (!paths.length) return new Map<string, string>()
  const { data, error } = await supabase.storage
    .from(UPLOAD_BUCKET)
    .createSignedUrls(paths, 3600)
  if (error) throw new Error(error.message)
  const out = new Map<string, string>()
  for (const d of data ?? [])
    if (d.path && d.signedUrl) out.set(d.path, d.signedUrl)
  return out
}

// ---------------------------------------------------------------- public page

export const UPLOAD_BUCKET = 'survey-uploads'
export const MAX_UPLOAD_MB = 5
export const UPLOAD_ACCEPT = 'image/*,application/pdf'

export function usePublicSurvey(code: string) {
  return useQuery({
    queryKey: ['public-survey', code],
    queryFn: async () => {
      const data = unwrap(
        await supabase.rpc('get_public_survey', { p_code: code })
      ) as PublicSurvey | null
      return data
        ? { ...data, definition: normalizeDefinition(data.definition) }
        : null
    },
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  })
}

/** Upload one respondent file; returns its storage path. Throws 'too large' / 'bad type'. */
export async function uploadRespondentFile(surveyId: string, file: File) {
  if (!/^image\//.test(file.type) && file.type !== 'application/pdf')
    throw new Error('bad type')
  if (file.type.startsWith('image/'))
    file = await shrinkImage(file, { max: 1600 })
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error('too large')
  const ext = (file.name.split('.').pop() ?? 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8)
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  const path = `${surveyId}/${rand}.${ext || 'bin'}`
  const { error } = await supabase.storage
    .from(UPLOAD_BUCKET)
    .upload(path, file, { contentType: file.type })
  if (error) throw new Error(error.message)
  return path
}

export async function submitSurvey(args: {
  code: string
  answers: Answers
  device: string | null
  locale: string
  /** token of a shop's personal link (survey email) */
  invite?: string | null
}) {
  return unwrap(
    await supabase.rpc('submit_survey_response', {
      p_code: args.code,
      p_answers: args.answers,
      p_device: args.device,
      p_locale: args.locale,
      ...(args.invite && { p_invite: args.invite }),
    })
  ) as string
}

/**
 * A personal link's state: 'answered', 'open', or null when the token is not this survey's
 * (then the page works as the public link).
 */
export function useInviteState(code: string, token: string | null) {
  return useQuery({
    queryKey: ['survey-invite', code, token],
    enabled: !!token,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('survey_invite_answered', {
        p_code: code,
        p_token: token,
      })
      if (error) return null // older database: treat as the public link
      return data === null ? null : data ? 'answered' : 'open'
    },
  })
}

// ---------------------------------------------------------------- this device

const doneKey = (surveyId: string) => `mc-survey-done:${surveyId}`

export function answeredOnDevice(surveyId: string) {
  try {
    return !!localStorage.getItem(doneKey(surveyId))
  } catch {
    return false
  }
}

export function markAnsweredOnDevice(surveyId: string) {
  try {
    localStorage.setItem(doneKey(surveyId), new Date().toISOString())
  } catch {
    // storage blocked: the database still checks the device id
  }
}
