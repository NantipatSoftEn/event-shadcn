import { useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  GitBranch,
  GripVertical,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { uploadSurveyImage } from '../data/api'
import {
  changeType,
  type Choice,
  type Condition,
  type ConditionOp,
  isChoiceType,
  isNumericType,
  liveChoices,
  newId,
  type Question,
  type QuestionType,
  type Section,
  SUBMIT,
  type SurveyDefinition,
  type Target,
  TYPE_LABEL,
  TYPE_ORDER,
} from '../data/schema'

type Props = {
  q: Question
  index: number
  def: SurveyDefinition
  surveyId: string
  /** answers exist: deleting options marks them deleted instead */
  hasAnswers: boolean
  onChange: (q: Question) => void
  onDelete: () => void
  onDuplicate: () => void
  onMove: (dir: -1 | 1) => void
  canMoveUp: boolean
  canMoveDown: boolean
  dragProps: React.HTMLAttributes<HTMLElement>
}

export function QuestionEditor({
  q,
  index,
  def,
  surveyId,
  hasAnswers,
  onChange,
  onDelete,
  onDuplicate,
  onMove,
  canMoveUp,
  canMoveDown,
  dragProps,
}: Props) {
  const set = (patch: Partial<Question>) => onChange({ ...q, ...patch })

  return (
    <div className='rounded-xl border bg-card shadow-xs'>
      <div className='flex items-center gap-1 border-b px-2 py-1.5'>
        <span
          {...dragProps}
          className='cursor-grab p-1 text-muted-foreground active:cursor-grabbing'
          title='ลากเพื่อย้าย'
        >
          <GripVertical className='size-4' />
        </span>
        <span className='text-sm font-medium text-muted-foreground'>
          ข้อ {index + 1}
        </span>
        <Select
          value={q.type}
          onValueChange={(t) => onChange(changeType(q, t as QuestionType))}
        >
          <SelectTrigger size='sm' className='ms-2 h-8 w-44'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TYPE_ORDER.map((t) => (
              <SelectItem key={t} value={t}>
                {TYPE_LABEL[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className='ms-auto flex items-center'>
          <IconBtn
            label='เลื่อนขึ้น'
            onClick={() => onMove(-1)}
            disabled={!canMoveUp}
          >
            <ArrowUp />
          </IconBtn>
          <IconBtn
            label='เลื่อนลง'
            onClick={() => onMove(1)}
            disabled={!canMoveDown}
          >
            <ArrowDown />
          </IconBtn>
          <IconBtn label='ทำสำเนาข้อนี้' onClick={onDuplicate}>
            <Copy />
          </IconBtn>
          <IconBtn label='ลบข้อนี้' onClick={onDelete} destructive>
            <Trash2 />
          </IconBtn>
        </div>
      </div>

      <div className='space-y-4 p-3 sm:p-4'>
        <div className='space-y-2'>
          <Textarea
            value={q.title}
            placeholder='พิมพ์คำถาม'
            onChange={(e) => set({ title: e.target.value })}
            rows={1}
            className='min-h-10 text-base font-medium'
          />
          <Textarea
            value={q.description ?? ''}
            placeholder='คำอธิบายใต้คำถาม (ไม่บังคับ)'
            onChange={(e) => set({ description: e.target.value || undefined })}
            rows={1}
            className='min-h-9 text-sm'
          />
        </div>

        <QuestionImage
          url={q.image_url}
          surveyId={surveyId}
          onChange={(image_url) => set({ image_url })}
        />

        <TypeFields q={q} def={def} hasAnswers={hasAnswers} set={set} />

        <ConditionEditor q={q} def={def} set={set} />

        <div className='flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-3'>
          <Label className='flex items-center gap-2 font-normal'>
            <Switch
              checked={!!q.required}
              onCheckedChange={(required) => set({ required })}
            />
            บังคับตอบ
          </Label>
          {(q.type === 'single' ||
            q.type === 'multi' ||
            q.type === 'dropdown') && (
            <Label className='flex items-center gap-2 font-normal'>
              <Switch
                checked={!!q.allow_other}
                onCheckedChange={(allow_other) => set({ allow_other })}
              />
              มีตัวเลือก "อื่นๆ (โปรดระบุ)"
            </Label>
          )}
        </div>
      </div>
    </div>
  )
}

function IconBtn({
  label,
  children,
  onClick,
  disabled,
  destructive,
}: {
  label: string
  children: React.ReactNode
  onClick: () => void
  disabled?: boolean
  destructive?: boolean
}) {
  return (
    <Button
      type='button'
      variant='ghost'
      size='icon'
      className={cn('size-8', destructive && 'hover:text-destructive')}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  )
}

function QuestionImage({
  url,
  surveyId,
  onChange,
}: {
  url?: string
  surveyId: string
  onChange: (url: string | undefined) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    try {
      onChange(await uploadSurveyImage(surveyId, 'question', f))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'อัปโหลดไม่สำเร็จ')
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  return (
    <div>
      <input
        ref={ref}
        type='file'
        accept='image/*'
        className='hidden'
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {url ? (
        <div className='relative inline-block'>
          <img
            src={url}
            alt=''
            className='max-h-48 rounded-lg border object-contain'
          />
          <Button
            type='button'
            size='icon'
            variant='secondary'
            className='absolute end-1 top-1 size-7'
            aria-label='เอารูปออก'
            onClick={() => onChange(undefined)}
          >
            <X />
          </Button>
        </div>
      ) : (
        <Button
          type='button'
          variant='ghost'
          size='sm'
          className='text-muted-foreground'
          onClick={() => ref.current?.click()}
          disabled={busy}
        >
          {busy ? <Loader2 className='animate-spin' /> : <ImagePlus />}
          ใส่รูปประกอบ
        </Button>
      )}
    </div>
  )
}

const intOr = (v: string, fallback?: number) => {
  if (v.trim() === '') return fallback
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function TypeFields({
  q,
  def,
  hasAnswers,
  set,
}: {
  q: Question
  def: SurveyDefinition
  hasAnswers: boolean
  set: (p: Partial<Question>) => void
}) {
  if (isChoiceType(q.type))
    return (
      <div className='space-y-3'>
        <ChoiceList
          items={q.options ?? []}
          hasAnswers={hasAnswers}
          placeholder='ตัวเลือก'
          marker={
            q.type === 'multi'
              ? 'square'
              : q.type === 'dropdown'
                ? 'number'
                : 'circle'
          }
          onChange={(options) => set({ options })}
          extra={
            q.type === 'single' || q.type === 'dropdown'
              ? (o) => (
                  <GoToSelect
                    def={def}
                    qid={q.id}
                    value={q.go_to?.[o.id]}
                    onChange={(t) => {
                      const go_to = { ...(q.go_to ?? {}) }
                      if (t) go_to[o.id] = t
                      else delete go_to[o.id]
                      set({
                        go_to: Object.keys(go_to).length ? go_to : undefined,
                      })
                    }}
                  />
                )
              : undefined
          }
        />
        {q.type === 'multi' && (
          <div className='flex flex-wrap items-center gap-3 text-sm'>
            <span className='text-muted-foreground'>จำนวนที่เลือกได้</span>
            <NumberBox
              label='ขั้นต่ำ'
              value={q.min_select}
              onChange={(min_select) =>
                set({ min_select: min_select || undefined })
              }
              min={0}
            />
            <NumberBox
              label='สูงสุด'
              value={q.max_select}
              onChange={(max_select) =>
                set({ max_select: max_select || undefined })
              }
              min={0}
            />
          </div>
        )}
      </div>
    )

  if (q.type === 'stars')
    return (
      <div className='flex flex-wrap items-center gap-3 text-sm'>
        <span className='text-muted-foreground'>จำนวนดาว</span>
        <Select
          value={String(q.scale_max ?? 5)}
          onValueChange={(v) => set({ scale_max: Number(v) })}
        >
          <SelectTrigger size='sm' className='w-24'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} ดาว
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )

  if (q.type === 'scale' || q.type === 'grid')
    return (
      <div className='space-y-3'>
        {q.type === 'grid' && (
          <ChoiceList
            items={q.rows ?? []}
            hasAnswers={hasAnswers}
            placeholder='หัวข้อที่ให้คะแนน'
            marker='number'
            onChange={(rows) => set({ rows })}
            addLabel='เพิ่มหัวข้อ'
          />
        )}
        <div className='flex flex-wrap items-center gap-2 text-sm'>
          <span className='text-muted-foreground'>คะแนนจาก</span>
          {q.type === 'scale' ? (
            <Select
              value={String(q.scale_min ?? 1)}
              onValueChange={(v) => set({ scale_min: Number(v) })}
            >
              <SelectTrigger size='sm' className='w-20'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='0'>0</SelectItem>
                <SelectItem value='1'>1</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <span className='font-medium'>1</span>
          )}
          <span className='text-muted-foreground'>ถึง</span>
          <Select
            value={String(q.scale_max ?? (q.type === 'grid' ? 5 : 10))}
            onValueChange={(v) => set({ scale_max: Number(v) })}
          >
            <SelectTrigger size='sm' className='w-20'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='grid gap-2 sm:grid-cols-2'>
          <Input
            value={q.label_min ?? ''}
            placeholder='ป้ายฝั่งน้อย เช่น ไม่พอใจเลย'
            onChange={(e) => set({ label_min: e.target.value || undefined })}
          />
          <Input
            value={q.label_max ?? ''}
            placeholder='ป้ายฝั่งมาก เช่น พอใจมาก'
            onChange={(e) => set({ label_max: e.target.value || undefined })}
          />
        </div>
      </div>
    )

  if (q.type === 'number')
    return (
      <div className='flex flex-wrap items-center gap-3 text-sm'>
        <span className='text-muted-foreground'>ช่วงที่รับ</span>
        <NumberBox
          label='ต่ำสุด'
          value={q.number_min}
          onChange={(number_min) => set({ number_min })}
        />
        <NumberBox
          label='สูงสุด'
          value={q.number_max}
          onChange={(number_max) => set({ number_max })}
        />
      </div>
    )

  if (q.type === 'file')
    return (
      <div className='flex flex-wrap items-center gap-3 text-sm'>
        <span className='text-muted-foreground'>
          ผู้ตอบแนบรูปหรือ PDF ได้ ไม่เกิน 5 MB ต่อไฟล์ · จำนวนไฟล์สูงสุด
        </span>
        <Select
          value={String(q.max_files ?? 1)}
          onValueChange={(v) => set({ max_files: Number(v) })}
        >
          <SelectTrigger size='sm' className='w-20'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[1, 2, 3, 4, 5].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )

  return (
    <p className='text-sm text-muted-foreground'>
      {q.type === 'long'
        ? 'ผู้ตอบพิมพ์ได้หลายบรรทัด'
        : q.type === 'date'
          ? 'ผู้ตอบเลือกวันที่จากปฏิทิน'
          : q.type === 'phone'
            ? 'ตรวจรูปแบบเบอร์โทรให้'
            : q.type === 'email'
              ? 'ตรวจรูปแบบอีเมลให้'
              : 'ผู้ตอบพิมพ์คำตอบสั้นๆ หนึ่งบรรทัด'}
    </p>
  )
}

function NumberBox({
  label,
  value,
  onChange,
  min,
}: {
  label: string
  value: number | undefined
  onChange: (n: number | undefined) => void
  min?: number
}) {
  return (
    <label className='flex items-center gap-1.5'>
      <span className='text-muted-foreground'>{label}</span>
      <Input
        type='number'
        className='h-8 w-24'
        min={min}
        value={value ?? ''}
        onChange={(e) => onChange(intOr(e.target.value))}
      />
    </label>
  )
}

function ChoiceList({
  items,
  hasAnswers,
  placeholder,
  marker,
  onChange,
  extra,
  addLabel = 'เพิ่มตัวเลือก',
}: {
  items: Choice[]
  hasAnswers: boolean
  placeholder: string
  marker: 'circle' | 'square' | 'number'
  onChange: (items: Choice[]) => void
  extra?: (c: Choice) => React.ReactNode
  addLabel?: string
}) {
  const live = liveChoices(items)
  const hidden = items.filter((c) => c.deleted)
  const update = (id: string, patch: Partial<Choice>) =>
    onChange(items.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  const remove = (id: string) =>
    onChange(
      hasAnswers
        ? items.map((c) => (c.id === id ? { ...c, deleted: true } : c))
        : items.filter((c) => c.id !== id)
    )
  const move = (id: string, dir: -1 | 1) => {
    const i = items.findIndex((c) => c.id === id)
    // step over hidden ones
    let j = i + dir
    while (items[j]?.deleted) j += dir
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const add = (label?: string) =>
    onChange([
      ...items,
      { id: newId('o'), label: label ?? `${placeholder} ${live.length + 1}` },
    ])

  return (
    <div className='space-y-1.5'>
      {live.map((c, i) => (
        <div
          key={c.id}
          className='flex flex-wrap items-center gap-1.5 sm:flex-nowrap'
        >
          <span
            className={cn(
              'flex size-5 shrink-0 items-center justify-center border text-[10px] text-muted-foreground',
              marker === 'circle' && 'rounded-full',
              marker === 'square' && 'rounded-sm',
              marker === 'number' && 'border-0'
            )}
          >
            {marker === 'number' ? `${i + 1}.` : ''}
          </span>
          <Input
            value={c.label}
            placeholder={placeholder}
            onChange={(e) => update(c.id, { label: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add('')
              }
            }}
            onPaste={(e) => {
              // paste several lines = several options
              const lines = e.clipboardData
                .getData('text')
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean)
              if (lines.length < 2) return
              e.preventDefault()
              const at = items.findIndex((x) => x.id === c.id)
              const next = [...items]
              next.splice(
                at,
                1,
                { ...c, label: lines[0] },
                ...lines.slice(1).map((label) => ({ id: newId('o'), label }))
              )
              onChange(next)
            }}
            className='h-9 min-w-0 flex-1'
          />
          {extra?.(c)}
          <div className='flex shrink-0'>
            <IconBtn
              label='เลื่อนขึ้น'
              onClick={() => move(c.id, -1)}
              disabled={i === 0}
            >
              <ArrowUp />
            </IconBtn>
            <IconBtn
              label='เลื่อนลง'
              onClick={() => move(c.id, 1)}
              disabled={i === live.length - 1}
            >
              <ArrowDown />
            </IconBtn>
            <IconBtn
              label='ลบ'
              onClick={() => remove(c.id)}
              disabled={live.length <= 1}
              destructive
            >
              <X />
            </IconBtn>
          </div>
        </div>
      ))}
      <Button type='button' variant='ghost' size='sm' onClick={() => add()}>
        <Plus /> {addLabel}
      </Button>
      <p className='text-xs text-muted-foreground'>
        กด Enter เพื่อเพิ่มบรรทัดใหม่
        หรือวางข้อความหลายบรรทัดเพื่อเพิ่มหลายตัวเลือกพร้อมกัน
      </p>
      {hidden.length > 0 && (
        <div className='rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground'>
          <p className='mb-1'>ที่ลบแล้ว (คำตอบเดิมยังอยู่ในผลสรุป):</p>
          <div className='flex flex-wrap gap-1'>
            {hidden.map((c) => (
              <button
                key={c.id}
                type='button'
                className='rounded border bg-background px-2 py-0.5 hover:bg-accent'
                onClick={() => update(c.id, { deleted: false })}
                title='กดเพื่อนำกลับมา'
              >
                {c.label || '—'} ↺
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Section targets in order, for the "go to" menus. */
function sectionTargets(def: SurveyDefinition) {
  return def.sections.map((s, i) => ({
    id: s.id,
    label: `หน้า ${i + 1}${s.title ? `: ${s.title}` : ''}`,
  }))
}

const AUTO = '__auto'

function GoToSelect({
  def,
  qid,
  value,
  onChange,
}: {
  def: SurveyDefinition
  qid: string
  value: Target | undefined
  onChange: (t: Target | undefined) => void
}) {
  if (def.sections.length < 2 && value === undefined) return null
  const own = def.sections.find((s) => s.questions.some((q) => q.id === qid))
  return (
    <Select
      value={value ?? AUTO}
      onValueChange={(v) => onChange(v === AUTO ? undefined : v)}
    >
      <SelectTrigger
        size='sm'
        className={cn(
          'h-9 w-full sm:w-44',
          value && 'border-primary text-primary'
        )}
        title='ถ้าเลือกข้อนี้ ไปหน้าไหนต่อ'
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={AUTO}>ไปหน้าถัดไปตามปกติ</SelectItem>
        {sectionTargets(def)
          .filter((s) => s.id !== own?.id)
          .map((s) => (
            <SelectItem key={s.id} value={s.id}>
              ไป {s.label}
            </SelectItem>
          ))}
        <SelectItem value={SUBMIT}>ส่งแบบประเมินเลย</SelectItem>
      </SelectContent>
    </Select>
  )
}

const OP_LABEL: Record<ConditionOp, string> = {
  eq: 'เท่ากับ',
  neq: 'ไม่ใช่',
  includes: 'มีการเลือก',
  lte: 'น้อยกว่าหรือเท่ากับ',
  gte: 'มากกว่าหรือเท่ากับ',
  answered: 'ตอบแล้ว (อะไรก็ได้)',
  empty: 'ไม่ได้ตอบ',
}

function opsFor(src: Question): ConditionOp[] {
  if (src.type === 'single' || src.type === 'dropdown')
    return ['eq', 'neq', 'answered', 'empty']
  if (src.type === 'multi') return ['includes', 'neq', 'answered', 'empty']
  if (isNumericType(src.type))
    return ['lte', 'gte', 'eq', 'neq', 'answered', 'empty']
  return ['answered', 'empty', 'eq']
}

function ConditionEditor({
  q,
  def,
  set,
}: {
  q: Question
  def: SurveyDefinition
  set: (p: Partial<Question>) => void
}) {
  // questions before this one (in form order)
  const before: Question[] = []
  for (const s of def.sections) {
    const i = s.questions.findIndex((x) => x.id === q.id)
    if (i >= 0) {
      before.push(
        ...s.questions
          .slice(0, i)
          .filter((x) => !x.deleted && x.type !== 'file')
      )
      break
    }
    before.push(...s.questions.filter((x) => !x.deleted && x.type !== 'file'))
  }
  const cond = q.show_if
  if (!cond) {
    if (!before.length) return null
    return (
      <Button
        type='button'
        variant='ghost'
        size='sm'
        className='text-muted-foreground'
        onClick={() => {
          const src = before[before.length - 1]
          set({
            show_if: {
              question_id: src.id,
              op: opsFor(src)[0],
              value: defaultValue(src),
            },
          })
        }}
      >
        <GitBranch /> แสดงข้อนี้เฉพาะเมื่อ…
      </Button>
    )
  }
  const src = before.find((x) => x.id === cond.question_id)
  const update = (patch: Partial<Condition>) =>
    set({ show_if: { ...cond, ...patch } })
  const needsValue = cond.op !== 'answered' && cond.op !== 'empty'

  return (
    <div className='space-y-2 rounded-lg border border-dashed border-primary/50 bg-primary/5 p-3'>
      <div className='flex items-center justify-between gap-2'>
        <p className='flex items-center gap-1.5 text-sm font-medium'>
          <GitBranch className='size-4' /> แสดงข้อนี้เฉพาะเมื่อ
        </p>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          className='h-7'
          onClick={() => set({ show_if: undefined })}
        >
          <X /> เอาเงื่อนไขออก
        </Button>
      </div>
      {!src && (
        <p className='text-xs text-destructive'>
          ข้อที่ใช้เป็นเงื่อนไขถูกลบหรือย้ายไปอยู่หลังข้อนี้ เลือกข้อใหม่
        </p>
      )}
      <div className='flex flex-wrap items-center gap-2'>
        <Select
          value={src ? cond.question_id : ''}
          onValueChange={(id) => {
            const s = before.find((x) => x.id === id)!
            update({
              question_id: id,
              op: opsFor(s)[0],
              value: defaultValue(s),
            })
          }}
        >
          <SelectTrigger size='sm' className='w-full sm:w-64'>
            <SelectValue placeholder='เลือกข้อ' />
          </SelectTrigger>
          <SelectContent>
            {before.map((x) => (
              <SelectItem key={x.id} value={x.id}>
                ข้อ "{x.title || 'ไม่มีชื่อ'}"
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {src && (
          <Select
            value={cond.op}
            onValueChange={(op) => update({ op: op as ConditionOp })}
          >
            <SelectTrigger size='sm' className='w-44'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {opsFor(src).map((op) => (
                <SelectItem key={op} value={op}>
                  {OP_LABEL[op]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {src && needsValue && (
          <ValueInput src={src} cond={cond} update={update} />
        )}
      </div>
    </div>
  )
}

function defaultValue(src: Question): string | number | undefined {
  if (isChoiceType(src.type)) return liveChoices(src.options)[0]?.id
  if (src.type === 'stars') return 2
  if (src.type === 'scale') return src.scale_min ?? 1
  return undefined
}

function ValueInput({
  src,
  cond,
  update,
}: {
  src: Question
  cond: Condition
  update: (p: Partial<Condition>) => void
}) {
  if (isChoiceType(src.type))
    return (
      <Select
        value={String(cond.value ?? '')}
        onValueChange={(value) => update({ value })}
      >
        <SelectTrigger size='sm' className='w-full sm:w-56'>
          <SelectValue placeholder='เลือกตัวเลือก' />
        </SelectTrigger>
        <SelectContent>
          {liveChoices(src.options).map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.label || '—'}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  if (src.type === 'stars' || src.type === 'scale') {
    const min = src.type === 'stars' ? 1 : (src.scale_min ?? 1)
    const max = src.scale_max ?? (src.type === 'stars' ? 5 : 10)
    return (
      <Select
        value={String(cond.value ?? min)}
        onValueChange={(v) => update({ value: Number(v) })}
      >
        <SelectTrigger size='sm' className='w-24'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
            <SelectItem key={n} value={String(n)}>
              {n}
              {src.type === 'stars' ? ' ดาว' : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }
  return (
    <Input
      className='h-8 w-40'
      type={src.type === 'number' ? 'number' : 'text'}
      value={cond.value === undefined ? '' : String(cond.value)}
      onChange={(e) =>
        update({
          value: src.type === 'number' ? intOr(e.target.value) : e.target.value,
        })
      }
    />
  )
}

/** "After this page" menu on a section. */
export function SectionNextSelect({
  def,
  section,
  index,
  onChange,
}: {
  def: SurveyDefinition
  section: Section
  index: number
  onChange: (t: Target | undefined) => void
}) {
  const isLast = index === def.sections.length - 1
  return (
    <div className='flex flex-wrap items-center gap-2 text-sm'>
      <span className='text-muted-foreground'>หลังจบหน้านี้</span>
      <Select
        value={section.next ?? AUTO}
        onValueChange={(v) => onChange(v === AUTO ? undefined : v)}
      >
        <SelectTrigger size='sm' className='w-64'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTO}>
            {isLast ? 'ส่งแบบประเมิน (หน้าสุดท้าย)' : 'ไปหน้าถัดไป'}
          </SelectItem>
          {sectionTargets(def)
            .filter((s) => s.id !== section.id)
            .map((s) => (
              <SelectItem key={s.id} value={s.id}>
                ไป {s.label}
              </SelectItem>
            ))}
          {!isLast && <SelectItem value={SUBMIT}>ส่งแบบประเมินเลย</SelectItem>}
        </SelectContent>
      </Select>
    </div>
  )
}
