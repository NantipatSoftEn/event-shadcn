// Results maths for the back office: filters, per-question summaries and the Excel rows.
// Pure functions, unit tested.
import { format } from 'date-fns'
import type { SurveyResponse } from './api'
import {
  allQuestions,
  answerText,
  type ChoiceAnswer,
  type FileAnswer,
  type GridAnswer,
  isAnswered,
  type MultiAnswer,
  OTHER,
  type Question,
  type SurveyDefinition,
} from './schema'

/** 'YYYY-MM-DD' in Thai time. */
export const bkkDay = (iso: string) =>
  new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10)

export type AnswerFilter =
  | { question_id: string; kind: 'choice'; value: string }
  | { question_id: string; kind: 'range'; min?: number; max?: number }

export type Filters = {
  /** 'YYYY-MM-DD', Thai time, inclusive */
  from?: string
  to?: string
  answer?: AnswerFilter
}

export function matchesAnswer(
  f: AnswerFilter,
  q: Question | undefined,
  r: SurveyResponse
) {
  const a = r.answers[f.question_id]
  if (!q || !isAnswered(q, a)) return false
  if (f.kind === 'choice') {
    if (q.type === 'multi') return (a as MultiAnswer).choices.includes(f.value)
    return (a as ChoiceAnswer).choice === f.value
  }
  const n = a as number
  if (typeof n !== 'number') return false
  if (f.min !== undefined && n < f.min) return false
  if (f.max !== undefined && n > f.max) return false
  return true
}

export function applyFilters(
  def: SurveyDefinition,
  rows: SurveyResponse[],
  f: Filters
) {
  const q = f.answer
    ? allQuestions(def).find((x) => x.id === f.answer!.question_id)
    : undefined
  return rows.filter((r) => {
    const day = bkkDay(r.created_at)
    if (f.from && day < f.from) return false
    if (f.to && day > f.to) return false
    if (f.answer && !matchesAnswer(f.answer, q, r)) return false
    return true
  })
}

/** Answers per day (Thai time), every day between the first and last answer. */
export function perDay(rows: SurveyResponse[]) {
  if (!rows.length) return []
  const counts = new Map<string, number>()
  for (const r of rows) {
    const d = bkkDay(r.created_at)
    counts.set(d, (counts.get(d) ?? 0) + 1)
  }
  const days = [...counts.keys()].sort()
  const out: { day: string; n: number }[] = []
  const end = new Date(days[days.length - 1] + 'T00:00:00Z').getTime()
  for (
    let t = new Date(days[0] + 'T00:00:00Z').getTime();
    t <= end && out.length < 400;
    t += 86400000
  ) {
    const day = new Date(t).toISOString().slice(0, 10)
    out.push({ day, n: counts.get(day) ?? 0 })
  }
  return out
}

export type ChoiceStat = {
  id: string
  label: string
  n: number
  pct: number
  deleted?: boolean
}

export type QuestionStat =
  | { kind: 'choice'; answered: number; items: ChoiceStat[]; others: string[] }
  | {
      kind: 'number'
      answered: number
      avg: number | null
      min: number | null
      max: number | null
      /** stars / scale: how many picked each value */
      dist: { value: number; n: number; pct: number }[]
    }
  | {
      kind: 'grid'
      answered: number
      rows: {
        id: string
        label: string
        avg: number | null
        n: number
        deleted?: boolean
      }[]
      max: number
    }
  | {
      kind: 'text'
      answered: number
      items: { id: string; at: string; text: string }[]
    }
  | {
      kind: 'file'
      answered: number
      files: { id: string; at: string; paths: string[] }[]
    }

const pct = (n: number, of: number) =>
  of ? Math.round((n / of) * 1000) / 10 : 0

export function questionStat(
  q: Question,
  rows: SurveyResponse[]
): QuestionStat {
  const answered = rows.filter((r) => isAnswered(q, r.answers[q.id]))
  const n = answered.length
  switch (q.type) {
    case 'single':
    case 'dropdown':
    case 'multi': {
      const counts = new Map<string, number>()
      const others: string[] = []
      for (const r of answered) {
        const a = r.answers[q.id]
        const ids =
          q.type === 'multi'
            ? (a as MultiAnswer).choices
            : [(a as ChoiceAnswer).choice]
        for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
        const other = (a as ChoiceAnswer | MultiAnswer).other?.trim()
        if (ids.includes(OTHER) && other) others.push(other)
      }
      const items: ChoiceStat[] = (q.options ?? [])
        // a deleted option only shows when someone picked it
        .filter((o) => !o.deleted || counts.has(o.id))
        .map((o) => ({
          id: o.id,
          label: o.label,
          n: counts.get(o.id) ?? 0,
          pct: pct(counts.get(o.id) ?? 0, n),
          deleted: o.deleted,
        }))
      if (q.allow_other || counts.has(OTHER))
        items.push({
          id: OTHER,
          label: 'อื่นๆ',
          n: counts.get(OTHER) ?? 0,
          pct: pct(counts.get(OTHER) ?? 0, n),
        })
      return { kind: 'choice', answered: n, items, others }
    }
    case 'stars':
    case 'scale':
    case 'number': {
      const vals = answered.map((r) => r.answers[q.id] as number)
      const avg = vals.length
        ? vals.reduce((s, v) => s + v, 0) / vals.length
        : null
      let dist: { value: number; n: number; pct: number }[] = []
      if (q.type !== 'number') {
        const lo = q.type === 'stars' ? 1 : (q.scale_min ?? 1)
        const hi = q.scale_max ?? (q.type === 'stars' ? 5 : 10)
        dist = Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => {
          const v = lo + i
          const c = vals.filter((x) => x === v).length
          return { value: v, n: c, pct: pct(c, vals.length) }
        })
      }
      return {
        kind: 'number',
        answered: n,
        avg,
        min: vals.length ? Math.min(...vals) : null,
        max: vals.length ? Math.max(...vals) : null,
        dist,
      }
    }
    case 'grid': {
      const out = (q.rows ?? [])
        .map((row) => {
          const vals = answered
            .map((r) => (r.answers[q.id] as GridAnswer)[row.id])
            .filter((v): v is number => typeof v === 'number')
          return {
            id: row.id,
            label: row.label,
            n: vals.length,
            avg: vals.length
              ? vals.reduce((s, v) => s + v, 0) / vals.length
              : null,
            deleted: row.deleted,
          }
        })
        .filter((r) => !r.deleted || r.n > 0)
      return { kind: 'grid', answered: n, rows: out, max: q.scale_max ?? 5 }
    }
    case 'file':
      return {
        kind: 'file',
        answered: n,
        files: answered.map((r) => ({
          id: r.id,
          at: r.created_at,
          paths: r.answers[q.id] as FileAnswer,
        })),
      }
    default:
      return {
        kind: 'text',
        answered: n,
        items: answered
          .map((r) => ({
            id: r.id,
            at: r.created_at,
            text: String(r.answers[q.id]),
          }))
          .reverse(),
      }
  }
}

/** One row per response; columns = questions in form order (deleted ones last, marked). */
export function excelRows(def: SurveyDefinition, rows: SurveyResponse[]) {
  const qs = allQuestions(def)
  const ordered = [
    ...qs.filter((q) => !q.deleted),
    ...qs.filter((q) => q.deleted),
  ]
  const cols: { title: string; get: (r: SurveyResponse) => string | number }[] =
    []
  for (const q of ordered) {
    const title = (q.title || 'ไม่มีชื่อ') + (q.deleted ? ' (ลบแล้ว)' : '')
    if (q.type === 'grid') {
      for (const row of q.rows ?? [])
        cols.push({
          title: `${title} [${row.label}]`,
          get: (r) => {
            const v = (r.answers[q.id] as GridAnswer | undefined)?.[row.id]
            return typeof v === 'number' ? v : ''
          },
        })
      continue
    }
    cols.push({
      title,
      get: (r) => {
        const a = r.answers[q.id]
        if (a === undefined) return ''
        if (typeof a === 'number') return a
        if (q.type === 'file') return (a as FileAnswer).join('\n')
        return answerText(q, a)
      },
    })
  }
  const header = [
    'ลำดับ',
    'เวลาที่ตอบ',
    'ภาษา',
    'ร้าน (ตอบจากลิงก์ในอีเมล)',
    ...cols.map((c) => c.title),
  ]
  const body = rows.map((r, i) => [
    i + 1,
    format(new Date(r.created_at), 'yyyy-MM-dd HH:mm'),
    r.locale ?? 'th',
    r.shop ?? '',
    ...cols.map((c) => c.get(r)),
  ])
  return [header, ...body]
}
