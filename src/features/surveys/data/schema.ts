// The shape of a survey (surveys.definition in the database) and the pure rules around it:
// which questions show, where "next" goes, whether an answer is complete.
// No React here, so it is unit tested and shared by the builder, the public page and results.

export type QuestionType =
  | 'single'
  | 'multi'
  | 'dropdown'
  | 'stars'
  | 'scale'
  | 'grid'
  | 'short'
  | 'long'
  | 'number'
  | 'date'
  | 'phone'
  | 'email'
  | 'file'

export type Choice = { id: string; label: string; deleted?: boolean }

/** Where the respondent goes after a section: another section, or send the form. */
export type Target = string | typeof SUBMIT

export const SUBMIT = '__submit'
export const OTHER = '__other'

export type ConditionOp =
  | 'eq'
  | 'neq'
  | 'includes'
  | 'lte'
  | 'gte'
  | 'answered'
  | 'empty'

/** Show a question only when an earlier question's answer matches. */
export type Condition = {
  question_id: string
  op: ConditionOp
  /** option id for choice questions, a number for stars / scale / number */
  value?: string | number
}

export type Question = {
  id: string
  type: QuestionType
  title: string
  description?: string
  required?: boolean
  image_url?: string
  /** removed by the admin after answers came in: hidden from the form, kept in results */
  deleted?: boolean
  // choices (single / multi / dropdown)
  options?: Choice[]
  allow_other?: boolean
  min_select?: number
  max_select?: number
  /** single / dropdown: option id -> section to jump to when it is picked */
  go_to?: Record<string, Target>
  // stars (1..scale_max) / scale (scale_min..scale_max) / grid (1..scale_max per row)
  scale_min?: number
  scale_max?: number
  label_min?: string
  label_max?: string
  rows?: Choice[]
  // number
  number_min?: number
  number_max?: number
  // file
  max_files?: number
  show_if?: Condition
}

export type Section = {
  id: string
  title?: string
  description?: string
  questions: Question[]
  /** after this section; unset = the section below (or send, for the last one) */
  next?: Target
}

export type SurveyDefinition = { sections: Section[] }

// ---------------------------------------------------------------- answers

export type ChoiceAnswer = { choice: string; other?: string }
export type MultiAnswer = { choices: string[]; other?: string }
export type GridAnswer = Record<string, number>
/** storage paths in the survey-uploads bucket */
export type FileAnswer = string[]

export type Answer =
  | ChoiceAnswer
  | MultiAnswer
  | GridAnswer
  | FileAnswer
  | number
  | string

export type Answers = Record<string, Answer | undefined>

// ---------------------------------------------------------------- labels

export const TYPE_LABEL: Record<QuestionType, string> = {
  single: 'เลือกได้ข้อเดียว',
  multi: 'เลือกได้หลายข้อ',
  dropdown: 'ดรอปดาวน์',
  stars: 'ให้ดาว',
  scale: 'สเกลตัวเลข',
  grid: 'ตารางให้คะแนน',
  short: 'ข้อความสั้น',
  long: 'ข้อความยาว',
  number: 'ตัวเลข',
  date: 'วันที่',
  phone: 'เบอร์โทร',
  email: 'อีเมล',
  file: 'อัปโหลดรูป/ไฟล์',
}

export const TYPE_ORDER: QuestionType[] = [
  'single',
  'multi',
  'dropdown',
  'stars',
  'scale',
  'grid',
  'short',
  'long',
  'number',
  'date',
  'phone',
  'email',
  'file',
]

export const isChoiceType = (t: QuestionType) =>
  t === 'single' || t === 'multi' || t === 'dropdown'
export const isNumericType = (t: QuestionType) =>
  t === 'stars' || t === 'scale' || t === 'number'

// ---------------------------------------------------------------- building

export function newId(prefix = 'q') {
  const r =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12)
  return `${prefix}_${r}`
}

export function newQuestion(type: QuestionType): Question {
  const q: Question = { id: newId('q'), type, title: '', required: false }
  if (isChoiceType(type))
    q.options = [
      { id: newId('o'), label: 'ตัวเลือก 1' },
      { id: newId('o'), label: 'ตัวเลือก 2' },
    ]
  if (type === 'stars') q.scale_max = 5
  if (type === 'scale') {
    q.scale_min = 1
    q.scale_max = 10
  }
  if (type === 'grid') {
    q.scale_max = 5
    q.label_min = 'น้อยที่สุด'
    q.label_max = 'มากที่สุด'
    q.rows = [
      { id: newId('r'), label: 'หัวข้อ 1' },
      { id: newId('r'), label: 'หัวข้อ 2' },
    ]
  }
  if (type === 'file') q.max_files = 1
  return q
}

/** Change a question's type, keeping what still makes sense. */
export function changeType(q: Question, type: QuestionType): Question {
  const fresh = newQuestion(type)
  return {
    ...fresh,
    id: q.id,
    title: q.title,
    description: q.description,
    required: q.required,
    image_url: q.image_url,
    show_if: q.show_if,
    options:
      isChoiceType(type) && q.options?.length ? q.options : fresh.options,
    rows: type === 'grid' && q.rows?.length ? q.rows : fresh.rows,
  }
}

export function newSection(): Section {
  return { id: newId('s'), title: '', questions: [] }
}

/** Fresh ids everywhere (for "copy survey"), with conditions and jumps pointed at the new ids. */
export function cloneDefinition(def: SurveyDefinition): SurveyDefinition {
  const map = new Map<string, string>()
  const id = (old: string, prefix: string) => {
    if (!map.has(old)) map.set(old, newId(prefix))
    return map.get(old)!
  }
  // first pass: ids of sections, questions, options, rows
  for (const s of def.sections) {
    id(s.id, 's')
    for (const q of s.questions) {
      id(q.id, 'q')
      q.options?.forEach((o) => id(o.id, 'o'))
      q.rows?.forEach((r) => id(r.id, 'r'))
    }
  }
  const target = (t: Target | undefined) =>
    t === undefined || t === SUBMIT ? t : (map.get(t) ?? undefined)
  return {
    sections: def.sections.map((s) => ({
      ...s,
      id: map.get(s.id)!,
      next: target(s.next),
      questions: s.questions
        .filter((q) => !q.deleted)
        .map((q) => ({
          ...q,
          id: map.get(q.id)!,
          options: q.options
            ?.filter((o) => !o.deleted)
            .map((o) => ({ ...o, id: map.get(o.id)! })),
          rows: q.rows
            ?.filter((r) => !r.deleted)
            .map((r) => ({ ...r, id: map.get(r.id)! })),
          go_to: q.go_to
            ? Object.fromEntries(
                Object.entries(q.go_to)
                  .filter(([o]) => map.has(o))
                  .map(([o, t]) => [map.get(o)!, target(t)])
                  .filter(([, t]) => t !== undefined)
              )
            : undefined,
          show_if:
            q.show_if && map.has(q.show_if.question_id)
              ? {
                  ...q.show_if,
                  question_id: map.get(q.show_if.question_id)!,
                  value:
                    typeof q.show_if.value === 'string'
                      ? (map.get(q.show_if.value) ?? q.show_if.value)
                      : q.show_if.value,
                }
              : undefined,
        })),
    })),
  }
}

/** Every question in form order, deleted ones included (for results). */
export function allQuestions(def: SurveyDefinition): Question[] {
  return def.sections.flatMap((s) => s.questions)
}

export const liveChoices = (list: Choice[] | undefined) =>
  (list ?? []).filter((c) => !c.deleted)

/** Questions earlier than `qid` that a condition can look at. */
export function questionsBefore(def: SurveyDefinition, qid: string) {
  const out: Question[] = []
  for (const s of def.sections)
    for (const q of s.questions) {
      if (q.id === qid) return out
      if (!q.deleted && q.type !== 'file') out.push(q)
    }
  return out
}

// ---------------------------------------------------------------- answering

export function isAnswered(q: Question, a: Answer | undefined): boolean {
  if (a === undefined || a === null) return false
  switch (q.type) {
    case 'single':
    case 'dropdown': {
      const c = a as ChoiceAnswer
      if (!c.choice) return false
      return c.choice !== OTHER || !!c.other?.trim()
    }
    case 'multi': {
      const m = a as MultiAnswer
      return (
        (m.choices ?? []).filter((c) => c !== OTHER).length > 0 ||
        ((m.choices ?? []).includes(OTHER) && !!m.other?.trim())
      )
    }
    case 'grid':
      return Object.keys(a as GridAnswer).length > 0
    case 'file':
      return (a as FileAnswer).length > 0
    case 'stars':
    case 'scale':
    case 'number':
      return typeof a === 'number' && Number.isFinite(a)
    default:
      return typeof a === 'string' && a.trim() !== ''
  }
}

/** The number a stars / scale / number answer holds, else null. */
const numberOf = (a: Answer | undefined) =>
  typeof a === 'number' && Number.isFinite(a) ? a : null

export function conditionMet(
  cond: Condition,
  questions: Map<string, Question>,
  answers: Answers
): boolean {
  const src = questions.get(cond.question_id)
  if (!src) return true // the question it looked at is gone: show
  const a = answers[cond.question_id]
  const answered = isAnswered(src, a)
  if (cond.op === 'answered') return answered
  if (cond.op === 'empty') return !answered
  if (!answered) return false
  if (src.type === 'single' || src.type === 'dropdown') {
    const choice = (a as ChoiceAnswer).choice
    if (cond.op === 'eq') return choice === cond.value
    if (cond.op === 'neq') return choice !== cond.value
    return false
  }
  if (src.type === 'multi') {
    const has = (a as MultiAnswer).choices.includes(String(cond.value))
    if (cond.op === 'includes' || cond.op === 'eq') return has
    if (cond.op === 'neq') return !has
    return false
  }
  const n = numberOf(a)
  const v = Number(cond.value)
  if (n !== null && Number.isFinite(v)) {
    if (cond.op === 'eq') return n === v
    if (cond.op === 'neq') return n !== v
    if (cond.op === 'lte') return n <= v
    if (cond.op === 'gte') return n >= v
    return false
  }
  if (typeof a === 'string') {
    if (cond.op === 'eq') return a.trim() === String(cond.value ?? '').trim()
    if (cond.op === 'neq') return a.trim() !== String(cond.value ?? '').trim()
  }
  return false
}

export function questionMap(def: SurveyDefinition) {
  return new Map(allQuestions(def).map((q) => [q.id, q]))
}

/** Questions the respondent sees in a section, given the answers so far. */
export function visibleQuestions(
  def: SurveyDefinition,
  section: Section,
  answers: Answers
): Question[] {
  const map = questionMap(def)
  return section.questions.filter(
    (q) => !q.deleted && (!q.show_if || conditionMet(q.show_if, map, answers))
  )
}

/** Where "next" goes from a section: a jump picked by an answer, the section's own next, or the one below. */
export function nextTarget(
  def: SurveyDefinition,
  sectionIndex: number,
  answers: Answers
): Target {
  const section = def.sections[sectionIndex]
  for (const q of visibleQuestions(def, section, answers)) {
    if (!q.go_to || (q.type !== 'single' && q.type !== 'dropdown')) continue
    const choice = (answers[q.id] as ChoiceAnswer | undefined)?.choice
    const to = choice ? q.go_to[choice] : undefined
    if (to && (to === SUBMIT || def.sections.some((s) => s.id === to)))
      return to
  }
  if (
    section.next &&
    (section.next === SUBMIT || def.sections.some((s) => s.id === section.next))
  )
    return section.next
  return def.sections[sectionIndex + 1]?.id ?? SUBMIT
}

export type ProblemKey =
  | 'required'
  | 'other'
  | 'minSelect'
  | 'maxSelect'
  | 'gridRows'
  | 'number'
  | 'numberMin'
  | 'numberMax'
  | 'email'
  | 'phone'

export type Problem = { key: ProblemKey; n?: number }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^\+?[0-9][0-9\s-]{7,18}$/

/** What is wrong with one answer, or null. */
export function problemOf(q: Question, a: Answer | undefined): Problem | null {
  const answered = isAnswered(q, a)
  if (!answered) {
    if (
      (q.type === 'single' || q.type === 'dropdown') &&
      (a as ChoiceAnswer | undefined)?.choice === OTHER
    )
      return { key: 'other' }
    return q.required ? { key: 'required' } : null
  }
  switch (q.type) {
    case 'multi': {
      const m = a as MultiAnswer
      if (m.choices.includes(OTHER) && !m.other?.trim()) return { key: 'other' }
      const n = m.choices.length
      if (q.min_select && n < q.min_select)
        return { key: 'minSelect', n: q.min_select }
      if (q.max_select && n > q.max_select)
        return { key: 'maxSelect', n: q.max_select }
      return null
    }
    case 'grid': {
      if (!q.required) return null
      const rows = liveChoices(q.rows)
      const g = a as GridAnswer
      return rows.every((r) => typeof g[r.id] === 'number')
        ? null
        : { key: 'gridRows' }
    }
    case 'number': {
      const n = a as number
      if (q.number_min !== undefined && n < q.number_min)
        return { key: 'numberMin', n: q.number_min }
      if (q.number_max !== undefined && n > q.number_max)
        return { key: 'numberMax', n: q.number_max }
      return null
    }
    case 'email':
      return EMAIL_RE.test(String(a).trim()) ? null : { key: 'email' }
    case 'phone':
      return PHONE_RE.test(String(a).trim()) ? null : { key: 'phone' }
    default:
      return null
  }
}

/** Problems in the questions shown in a section, by question id. */
export function sectionProblems(
  def: SurveyDefinition,
  section: Section,
  answers: Answers
): Record<string, Problem> {
  const out: Record<string, Problem> = {}
  for (const q of visibleQuestions(def, section, answers)) {
    const p = problemOf(q, answers[q.id])
    if (p) out[q.id] = p
  }
  return out
}

/** The answers to send: only questions on the path the respondent took and could see. */
export function answersToSend(
  def: SurveyDefinition,
  path: number[],
  answers: Answers
): Answers {
  const out: Answers = {}
  for (const i of path) {
    for (const q of visibleQuestions(def, def.sections[i], answers)) {
      const a = answers[q.id]
      if (!isAnswered(q, a)) {
        // grid with some rows, or a choice with blank other text: drop it
        continue
      }
      out[q.id] = cleanAnswer(q, a!)
    }
  }
  return out
}

function cleanAnswer(q: Question, a: Answer): Answer {
  if (q.type === 'single' || q.type === 'dropdown') {
    const c = a as ChoiceAnswer
    return c.choice === OTHER
      ? { choice: OTHER, other: c.other?.trim() }
      : { choice: c.choice }
  }
  if (q.type === 'multi') {
    const m = a as MultiAnswer
    return m.choices.includes(OTHER)
      ? { choices: m.choices, other: m.other?.trim() }
      : { choices: m.choices }
  }
  if (typeof a === 'string') return a.trim()
  return a
}

/** Defaults and fixes after loading a definition from the database. */
export function normalizeDefinition(raw: unknown): SurveyDefinition {
  const d = raw as Partial<SurveyDefinition> | null
  const sections = Array.isArray(d?.sections) ? d!.sections : []
  return {
    sections: sections.map((s) => ({
      ...s,
      questions: Array.isArray(s.questions) ? s.questions : [],
    })),
  }
}

/** Text of one answer for lists and Excel. */
export function answerText(q: Question, a: Answer | undefined): string {
  if (a === undefined || a === null) return ''
  const label = (list: Choice[] | undefined, id: string) =>
    list?.find((c) => c.id === id)?.label ?? id
  switch (q.type) {
    case 'single':
    case 'dropdown': {
      const c = a as ChoiceAnswer
      return c.choice === OTHER
        ? `อื่นๆ: ${c.other ?? ''}`
        : label(q.options, c.choice)
    }
    case 'multi': {
      const m = a as MultiAnswer
      return (m.choices ?? [])
        .map((id) =>
          id === OTHER ? `อื่นๆ: ${m.other ?? ''}` : label(q.options, id)
        )
        .join(', ')
    }
    case 'grid':
      return Object.entries(a as GridAnswer)
        .map(([r, n]) => `${label(q.rows, r)}: ${n}`)
        .join(', ')
    case 'file':
      return `${(a as FileAnswer).length} ไฟล์`
    default:
      return String(a)
  }
}
