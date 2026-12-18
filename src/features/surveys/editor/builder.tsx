import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  EyeOff,
  Plus,
  RotateCcw,
  SplitSquareVertical,
  Trash2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  newId,
  newQuestion,
  newSection,
  type Question,
  type QuestionType,
  type Section,
  type SurveyDefinition,
  TYPE_LABEL,
  TYPE_ORDER,
} from '../data/schema'
import { QuestionEditor, SectionNextSelect } from './question-editor'

type Props = {
  def: SurveyDefinition
  onChange: (def: SurveyDefinition) => void
  surveyId: string
  responses: number
}

type Drag = { section: number; question: number } | null

/** Sections and questions of a survey: add, edit, reorder (drag or arrows), hide. */
export function SurveyBuilder({ def, onChange, surveyId, responses }: Props) {
  const hasAnswers = responses > 0
  const [drag, setDrag] = useState<Drag>(null)
  const [over, setOver] = useState<Drag>(null)

  const setSections = (sections: Section[]) => onChange({ ...def, sections })
  const setSection = (i: number, s: Section) =>
    setSections(def.sections.map((x, j) => (j === i ? s : x)))

  const setQuestion = (si: number, qi: number, q: Question) => {
    const s = def.sections[si]
    setSection(si, {
      ...s,
      questions: s.questions.map((x, j) => (j === qi ? q : x)),
    })
  }

  const addQuestion = (si: number, type: QuestionType, at?: number) => {
    const s = def.sections[si]
    const qs = [...s.questions]
    qs.splice(at ?? qs.length, 0, newQuestion(type))
    setSection(si, { ...s, questions: qs })
  }

  const removeQuestion = (si: number, qi: number) => {
    const s = def.sections[si]
    const q = s.questions[qi]
    setSection(si, {
      ...s,
      questions: hasAnswers
        ? s.questions.map((x, j) => (j === qi ? { ...q, deleted: true } : x))
        : s.questions.filter((_, j) => j !== qi),
    })
  }

  const duplicate = (si: number, qi: number) => {
    const s = def.sections[si]
    const q = s.questions[qi]
    const copy: Question = {
      ...structuredClone(q),
      id: newId('q'),
      title: q.title ? `${q.title} (สำเนา)` : '',
      go_to: undefined,
    }
    // new option ids so answers never mix
    if (copy.options)
      copy.options = copy.options.map((o) => ({ ...o, id: newId('o') }))
    if (copy.rows) copy.rows = copy.rows.map((r) => ({ ...r, id: newId('r') }))
    const qs = [...s.questions]
    qs.splice(qi + 1, 0, copy)
    setSection(si, { ...s, questions: qs })
  }

  /** Move a question to (section, index), across sections too. */
  const moveTo = (
    from: { section: number; question: number },
    to: { section: number; question: number }
  ) => {
    const sections = def.sections.map((s) => ({
      ...s,
      questions: [...s.questions],
    }))
    const [q] = sections[from.section].questions.splice(from.question, 1)
    let at = to.question
    if (from.section === to.section && from.question < to.question) at -= 1
    sections[to.section].questions.splice(at, 0, q)
    setSections(sections)
  }

  /** Step a question up or down among the visible ones; at a section edge it moves to the next section. */
  const step = (si: number, qi: number, dir: -1 | 1) => {
    const qs = def.sections[si].questions
    let j = qi + dir
    while (qs[j]?.deleted) j += dir
    if (j >= 0 && j < qs.length) {
      const sections = def.sections.map((s) => ({
        ...s,
        questions: [...s.questions],
      }))
      const list = sections[si].questions
      ;[list[qi], list[j]] = [list[j], list[qi]]
      setSections(sections)
      return
    }
    const ts = si + dir
    if (ts < 0 || ts >= def.sections.length) return
    moveTo(
      { section: si, question: qi },
      {
        section: ts,
        question: dir === 1 ? 0 : def.sections[ts].questions.length,
      }
    )
  }

  const moveSection = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= def.sections.length) return
    const next = [...def.sections]
    ;[next[i], next[j]] = [next[j], next[i]]
    setSections(next)
  }

  const removeSection = (i: number) => {
    const s = def.sections[i]
    const removedIds = new Set([s.id])
    let sections = def.sections.filter((_, j) => j !== i)
    // questions of a removed page move to the page above (or below), so nothing is lost
    if (s.questions.length && sections.length) {
      const into = Math.max(0, i - 1)
      sections = sections.map((x, j) =>
        j === into ? { ...x, questions: [...x.questions, ...s.questions] } : x
      )
    }
    // jumps that pointed at the removed page fall back to "next"
    sections = sections.map((x) => ({
      ...x,
      next: x.next && removedIds.has(x.next) ? undefined : x.next,
      questions: x.questions.map((q) =>
        q.go_to
          ? {
              ...q,
              go_to: Object.fromEntries(
                Object.entries(q.go_to).filter(([, t]) => !removedIds.has(t))
              ),
            }
          : q
      ),
    }))
    setSections(sections)
  }

  const addSection = (after: number) => {
    const next = [...def.sections]
    next.splice(after + 1, 0, newSection())
    setSections(next)
  }

  let number = 0

  return (
    <div className='mx-auto flex w-full max-w-3xl flex-col gap-4'>
      {hasAnswers && (
        <div className='rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100'>
          มีคนตอบแล้ว {responses.toLocaleString('th-TH')} คน แก้ไขได้ตามปกติ
          แต่ข้อหรือตัวเลือกที่ลบจะถูกซ่อนจากฟอร์มแทน คำตอบเดิมยังอยู่ในผลสรุป
          และการเปลี่ยนความหมายของคำถามอาจทำให้ผลเก่ากับใหม่เทียบกันไม่ได้
        </div>
      )}

      {def.sections.map((s, si) => {
        const visible = s.questions
          .map((q, qi) => ({ q, qi }))
          .filter(({ q }) => !q.deleted)
        const hidden = s.questions
          .map((q, qi) => ({ q, qi }))
          .filter(({ q }) => q.deleted)
        return (
          <div key={s.id} className='space-y-3'>
            <div className='rounded-xl border-s-4 border-primary bg-card p-3 shadow-xs sm:p-4'>
              <div className='mb-2 flex items-center gap-2'>
                <span className='rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground'>
                  หน้า {si + 1} / {def.sections.length}
                </span>
                <div className='ms-auto flex'>
                  <Button
                    variant='ghost'
                    size='icon'
                    className='size-8'
                    aria-label='เลื่อนหน้าขึ้น'
                    disabled={si === 0}
                    onClick={() => moveSection(si, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant='ghost'
                    size='icon'
                    className='size-8'
                    aria-label='เลื่อนหน้าลง'
                    disabled={si === def.sections.length - 1}
                    onClick={() => moveSection(si, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  {def.sections.length > 1 && (
                    <Button
                      variant='ghost'
                      size='icon'
                      className='size-8 hover:text-destructive'
                      aria-label='ลบหน้านี้'
                      title='ลบหน้านี้ (คำถามย้ายไปหน้าก่อนหน้า)'
                      onClick={() => removeSection(si)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </div>
              <Input
                value={s.title ?? ''}
                placeholder={`หัวข้อหน้า ${si + 1} (ไม่บังคับ)`}
                onChange={(e) =>
                  setSection(si, { ...s, title: e.target.value || undefined })
                }
                className='mb-2 font-medium'
              />
              <Textarea
                value={s.description ?? ''}
                placeholder='คำอธิบายหน้านี้ (ไม่บังคับ)'
                onChange={(e) =>
                  setSection(si, {
                    ...s,
                    description: e.target.value || undefined,
                  })
                }
                rows={1}
                className='min-h-9 text-sm'
              />
            </div>

            {visible.length === 0 && (
              <DropZone
                active={!!drag}
                over={over?.section === si && over.question === 0}
                onOver={() => setOver({ section: si, question: 0 })}
                onDrop={() => {
                  if (drag) moveTo(drag, { section: si, question: 0 })
                  setDrag(null)
                  setOver(null)
                }}
                empty
              />
            )}

            {visible.map(({ q, qi }, vi) => {
              number++
              const n = number - 1
              return (
                <div
                  key={q.id}
                  onDragOver={(e) => {
                    if (!drag) return
                    e.preventDefault()
                    const r = e.currentTarget.getBoundingClientRect()
                    const below = e.clientY > r.top + r.height / 2
                    setOver({ section: si, question: below ? qi + 1 : qi })
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    if (drag && over) moveTo(drag, over)
                    setDrag(null)
                    setOver(null)
                  }}
                  className={cn(
                    'relative transition-opacity',
                    drag?.section === si && drag.question === qi && 'opacity-40'
                  )}
                >
                  {over?.section === si && over.question === qi && (
                    <DropLine top />
                  )}
                  {over?.section === si && over.question === qi + 1 && (
                    <DropLine />
                  )}
                  <QuestionEditor
                    q={q}
                    index={n}
                    def={def}
                    surveyId={surveyId}
                    hasAnswers={hasAnswers}
                    onChange={(nq) => setQuestion(si, qi, nq)}
                    onDelete={() => removeQuestion(si, qi)}
                    onDuplicate={() => duplicate(si, qi)}
                    onMove={(dir) => step(si, qi, dir)}
                    canMoveUp={si > 0 || vi > 0}
                    canMoveDown={
                      si < def.sections.length - 1 || vi < visible.length - 1
                    }
                    dragProps={{
                      draggable: true,
                      onDragStart: (e) => {
                        e.dataTransfer.effectAllowed = 'move'
                        // drag image = the whole card
                        const card = (e.currentTarget as HTMLElement).closest(
                          '.rounded-xl'
                        )
                        if (card) e.dataTransfer.setDragImage(card, 20, 20)
                        setDrag({ section: si, question: qi })
                      },
                      onDragEnd: () => {
                        setDrag(null)
                        setOver(null)
                      },
                    }}
                  />
                </div>
              )
            })}

            {hidden.length > 0 && (
              <div className='rounded-lg border border-dashed p-2 text-sm text-muted-foreground'>
                <p className='mb-1 flex items-center gap-1.5'>
                  <EyeOff className='size-4' /> ข้อที่ลบแล้ว (ซ่อนจากฟอร์ม
                  คำตอบเดิมยังอยู่)
                </p>
                <div className='flex flex-wrap gap-1'>
                  {hidden.map(({ q, qi }) => (
                    <Button
                      key={q.id}
                      variant='outline'
                      size='sm'
                      className='h-7'
                      onClick={() =>
                        setQuestion(si, qi, { ...q, deleted: false })
                      }
                    >
                      <RotateCcw /> {q.title || TYPE_LABEL[q.type]}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className='flex flex-wrap items-center gap-2'>
              <AddQuestionMenu onPick={(t) => addQuestion(si, t)} />
              <Button variant='outline' onClick={() => addSection(si)}>
                <SplitSquareVertical /> เพิ่มหน้าใหม่ต่อจากนี้
              </Button>
            </div>
            {def.sections.length > 1 && (
              <SectionNextSelect
                def={def}
                section={s}
                index={si}
                onChange={(next) => setSection(si, { ...s, next })}
              />
            )}
          </div>
        )
      })}

      {def.sections.length === 0 && (
        <Button onClick={() => setSections([newSection()])}>
          <Plus /> เริ่มหน้าแรก
        </Button>
      )}
    </div>
  )
}

function DropLine({ top }: { top?: boolean }) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-x-0 z-10 h-1 rounded-full bg-primary',
        top ? '-top-2' : '-bottom-2'
      )}
    />
  )
}

function DropZone({
  active,
  over,
  onOver,
  onDrop,
  empty,
}: {
  active: boolean
  over: boolean
  onOver: () => void
  onDrop: () => void
  empty?: boolean
}) {
  return (
    <div
      onDragOver={(e) => {
        if (!active) return
        e.preventDefault()
        onOver()
      }}
      onDrop={(e) => {
        e.preventDefault()
        onDrop()
      }}
      className={cn(
        'rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground',
        over && 'border-primary bg-primary/5'
      )}
    >
      {empty ? 'หน้านี้ยังไม่มีคำถาม เพิ่มคำถามหรือลากคำถามมาวางที่นี่' : null}
    </div>
  )
}

function AddQuestionMenu({ onPick }: { onPick: (t: QuestionType) => void }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button>
          <Plus /> เพิ่มคำถาม
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='start' className='w-56'>
        {TYPE_ORDER.map((t) => (
          <DropdownMenuItem key={t} onClick={() => onPick(t)}>
            {TYPE_LABEL[t]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
