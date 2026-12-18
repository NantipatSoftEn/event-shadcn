import { useRef, useState } from 'react'
import { FileText, Loader2, Paperclip, Star, X } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { MAX_UPLOAD_MB, UPLOAD_ACCEPT, uploadRespondentFile } from '../data/api'
import {
  type Answer,
  type ChoiceAnswer,
  type FileAnswer,
  type GridAnswer,
  liveChoices,
  type MultiAnswer,
  OTHER,
  type Problem,
  type Question,
} from '../data/schema'

type Props = {
  q: Question
  value: Answer | undefined
  onChange: (v: Answer | undefined) => void
  problem?: Problem
  surveyId: string
  /** preview of a draft: no uploads */
  readOnly?: boolean
}

/** One question on the public survey page. */
export function QuestionCard({
  q,
  value,
  onChange,
  problem,
  surveyId,
  readOnly,
}: Props) {
  const { t } = useI18n()
  const hint = selectHint(q, t)
  return (
    <div
      id={`q-${q.id}`}
      className={cn(
        'rounded-xl border bg-card p-4 shadow-xs sm:p-5',
        problem && 'border-destructive/60'
      )}
    >
      <div className='mb-3 space-y-1'>
        <p className='leading-snug font-medium whitespace-pre-line'>
          {q.title}
          {q.required && (
            <span
              className='ms-1 text-destructive'
              aria-label={t('sv.required')}
            >
              *
            </span>
          )}
        </p>
        {q.description && (
          <p className='text-sm whitespace-pre-line text-muted-foreground'>
            {q.description}
          </p>
        )}
        {hint && <p className='text-xs text-muted-foreground'>{hint}</p>}
      </div>
      {q.image_url && (
        <img
          src={q.image_url}
          alt=''
          className='mb-3 max-h-80 w-full rounded-lg object-contain'
          loading='lazy'
        />
      )}
      <Input_
        q={q}
        value={value}
        onChange={onChange}
        surveyId={surveyId}
        readOnly={readOnly}
      />
      {problem && (
        <p className='mt-2 text-sm text-destructive' role='alert'>
          {problemText(problem, t)}
        </p>
      )}
    </div>
  )
}

type T = ReturnType<typeof useI18n>['t']

function selectHint(q: Question, t: T) {
  if (q.type !== 'multi') return null
  const { min_select: min, max_select: max } = q
  if (min && max) return t('sv.pickBetween', { min, max })
  if (min) return t('sv.pickAtLeast', { n: min })
  if (max) return t('sv.pickUpTo', { n: max })
  return null
}

function problemText(p: Problem, t: T) {
  switch (p.key) {
    case 'required':
      return t('sv.err.required')
    case 'other':
      return t('sv.err.other')
    case 'minSelect':
      return t('sv.err.minSelect', { n: p.n ?? 0 })
    case 'maxSelect':
      return t('sv.err.maxSelect', { n: p.n ?? 0 })
    case 'gridRows':
      return t('sv.err.gridRows')
    case 'number':
      return t('sv.err.number')
    case 'numberMin':
      return t('sv.err.numberMin', { n: p.n ?? 0 })
    case 'numberMax':
      return t('sv.err.numberMax', { n: p.n ?? 0 })
    case 'email':
      return t('sv.err.email')
    case 'phone':
      return t('sv.err.phone')
  }
}

function Input_({
  q,
  value,
  onChange,
  surveyId,
  readOnly,
}: Omit<Props, 'problem'>) {
  const { t } = useI18n()
  const options = liveChoices(q.options)

  switch (q.type) {
    case 'single': {
      const v = value as ChoiceAnswer | undefined
      return (
        <div className='space-y-2'>
          <RadioGroup
            value={v?.choice ?? ''}
            onValueChange={(choice) => onChange({ choice, other: v?.other })}
            className='gap-1'
          >
            {options.map((o) => (
              <Label
                key={o.id}
                className='flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 font-normal hover:bg-muted/60'
              >
                <RadioGroupItem value={o.id} />
                <span className='whitespace-pre-line'>{o.label}</span>
              </Label>
            ))}
            {q.allow_other && (
              <Label className='flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 font-normal hover:bg-muted/60'>
                <RadioGroupItem value={OTHER} />
                <span className='shrink-0'>{t('sv.other')}</span>
                <Input
                  value={v?.other ?? ''}
                  placeholder={t('sv.otherPlaceholder')}
                  onChange={(e) =>
                    onChange({ choice: OTHER, other: e.target.value })
                  }
                  className='h-8'
                />
              </Label>
            )}
          </RadioGroup>
          {v?.choice && !q.required && (
            <ClearButton onClick={() => onChange(undefined)} />
          )}
        </div>
      )
    }
    case 'dropdown': {
      const v = value as ChoiceAnswer | undefined
      return (
        <div className='space-y-2'>
          <Select
            value={v?.choice ?? ''}
            onValueChange={(choice) => onChange({ choice, other: v?.other })}
          >
            <SelectTrigger className='w-full sm:w-80'>
              <SelectValue placeholder={t('sv.choose')} />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
              {q.allow_other && (
                <SelectItem value={OTHER}>{t('sv.other')}</SelectItem>
              )}
            </SelectContent>
          </Select>
          {v?.choice === OTHER && (
            <Input
              value={v.other ?? ''}
              placeholder={t('sv.otherPlaceholder')}
              onChange={(e) =>
                onChange({ choice: OTHER, other: e.target.value })
              }
            />
          )}
          {v?.choice && !q.required && (
            <ClearButton onClick={() => onChange(undefined)} />
          )}
        </div>
      )
    }
    case 'multi': {
      const v = (value as MultiAnswer | undefined) ?? { choices: [] }
      const toggle = (id: string, on: boolean) => {
        const choices = on
          ? [...v.choices.filter((c) => c !== id), id]
          : v.choices.filter((c) => c !== id)
        onChange(choices.length || v.other ? { ...v, choices } : undefined)
      }
      return (
        <div className='space-y-1'>
          {options.map((o) => (
            <Label
              key={o.id}
              className='flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 font-normal hover:bg-muted/60'
            >
              <Checkbox
                checked={v.choices.includes(o.id)}
                onCheckedChange={(c) => toggle(o.id, c === true)}
              />
              <span className='whitespace-pre-line'>{o.label}</span>
            </Label>
          ))}
          {q.allow_other && (
            <Label className='flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 font-normal hover:bg-muted/60'>
              <Checkbox
                checked={v.choices.includes(OTHER)}
                onCheckedChange={(c) => toggle(OTHER, c === true)}
              />
              <span className='shrink-0'>{t('sv.other')}</span>
              <Input
                value={v.other ?? ''}
                placeholder={t('sv.otherPlaceholder')}
                onChange={(e) => {
                  const other = e.target.value
                  const choices = v.choices.includes(OTHER)
                    ? v.choices
                    : [...v.choices, OTHER]
                  onChange({ choices: other ? choices : v.choices, other })
                }}
                className='h-8'
              />
            </Label>
          )}
        </div>
      )
    }
    case 'stars':
      return (
        <Stars
          max={q.scale_max ?? 5}
          value={typeof value === 'number' ? value : 0}
          onChange={(n) => onChange(n || undefined)}
          clearable={!q.required}
        />
      )
    case 'scale': {
      const min = q.scale_min ?? 1
      const max = q.scale_max ?? 10
      const nums = range(min, max)
      return (
        <div className='space-y-2'>
          <div className='flex flex-wrap gap-1.5'>
            {nums.map((n) => (
              <button
                key={n}
                type='button'
                onClick={() =>
                  onChange(value === n && !q.required ? undefined : n)
                }
                aria-pressed={value === n}
                className={cn(
                  'flex size-10 items-center justify-center rounded-lg border text-sm font-medium transition-colors',
                  value === n
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                )}
              >
                {n}
              </button>
            ))}
          </div>
          {(q.label_min || q.label_max) && (
            <div className='flex justify-between gap-4 text-xs text-muted-foreground'>
              <span>
                {min} = {q.label_min}
              </span>
              <span className='text-end'>
                {max} = {q.label_max}
              </span>
            </div>
          )}
        </div>
      )
    }
    case 'grid': {
      const v = (value as GridAnswer | undefined) ?? {}
      const max = q.scale_max ?? 5
      const nums = range(1, max)
      const set = (row: string, n: number) => {
        const next = { ...v }
        if (next[row] === n && !q.required) delete next[row]
        else next[row] = n
        onChange(Object.keys(next).length ? next : undefined)
      }
      return (
        <div className='space-y-3'>
          {(q.label_min || q.label_max) && (
            <p className='text-xs text-muted-foreground'>
              1 = {q.label_min} · {max} = {q.label_max}
            </p>
          )}
          {liveChoices(q.rows).map((r) => (
            <div key={r.id} className='space-y-1.5'>
              <p className='text-sm'>{r.label}</p>
              <div className='flex flex-wrap gap-1.5'>
                {nums.map((n) => (
                  <button
                    key={n}
                    type='button'
                    onClick={() => set(r.id, n)}
                    aria-pressed={v[r.id] === n}
                    aria-label={`${r.label}: ${n}`}
                    className={cn(
                      'flex size-9 items-center justify-center rounded-lg border text-sm font-medium transition-colors',
                      v[r.id] === n
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'hover:bg-muted'
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )
    }
    case 'long':
      return (
        <Textarea
          value={(value as string | undefined) ?? ''}
          placeholder={t('sv.textPlaceholder')}
          onChange={(e) => onChange(e.target.value || undefined)}
          rows={4}
          maxLength={5000}
        />
      )
    case 'number':
      return (
        <Input
          type='number'
          inputMode='decimal'
          className='sm:w-60'
          value={typeof value === 'number' ? String(value) : ''}
          min={q.number_min}
          max={q.number_max}
          onChange={(e) => {
            const raw = e.target.value
            const n = raw === '' ? undefined : Number(raw)
            onChange(n === undefined || Number.isNaN(n) ? undefined : n)
          }}
        />
      )
    case 'date':
      return (
        <Input
          type='date'
          className='sm:w-60'
          value={(value as string | undefined) ?? ''}
          onChange={(e) => onChange(e.target.value || undefined)}
        />
      )
    case 'phone':
      return (
        <Input
          type='tel'
          inputMode='tel'
          autoComplete='tel'
          className='sm:w-80'
          value={(value as string | undefined) ?? ''}
          placeholder='08x-xxx-xxxx'
          onChange={(e) => onChange(e.target.value || undefined)}
          maxLength={20}
        />
      )
    case 'email':
      return (
        <Input
          type='email'
          inputMode='email'
          autoComplete='email'
          className='sm:w-80'
          value={(value as string | undefined) ?? ''}
          placeholder='name@example.com'
          onChange={(e) => onChange(e.target.value || undefined)}
          maxLength={200}
        />
      )
    case 'file':
      return (
        <FileInput
          max={q.max_files ?? 1}
          value={(value as FileAnswer | undefined) ?? []}
          onChange={(v) => onChange(v.length ? v : undefined)}
          surveyId={surveyId}
          disabled={readOnly}
        />
      )
    default:
      return (
        <Input
          value={(value as string | undefined) ?? ''}
          placeholder={t('sv.textPlaceholder')}
          onChange={(e) => onChange(e.target.value || undefined)}
          maxLength={500}
        />
      )
  }
}

function ClearButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n()
  return (
    <button
      type='button'
      onClick={onClick}
      className='text-xs text-muted-foreground underline-offset-2 hover:underline'
    >
      {t('sv.clear')}
    </button>
  )
}

const range = (a: number, b: number) =>
  a > b ? [] : Array.from({ length: Math.min(b - a + 1, 21) }, (_, i) => a + i)

function Stars({
  max,
  value,
  onChange,
  clearable,
}: {
  max: number
  value: number
  onChange: (n: number) => void
  clearable: boolean
}) {
  const { t } = useI18n()
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div
      className='flex flex-wrap items-center gap-1'
      onMouseLeave={() => setHover(0)}
    >
      {range(1, max).map((n) => (
        <button
          key={n}
          type='button'
          aria-label={t('sv.starsAria', { n })}
          aria-pressed={value === n}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(value === n && clearable ? 0 : n)}
          className='rounded p-0.5'
        >
          <Star
            className={cn(
              'size-8 transition-colors sm:size-9',
              n <= shown
                ? 'fill-amber-400 text-amber-400'
                : 'text-muted-foreground/40'
            )}
          />
        </button>
      ))}
      {value > 0 && (
        <span className='ms-2 text-sm text-muted-foreground'>
          {value}/{max}
        </span>
      )}
    </div>
  )
}

function FileInput({
  max,
  value,
  onChange,
  surveyId,
  disabled,
}: {
  max: number
  value: FileAnswer
  onChange: (v: FileAnswer) => void
  surveyId: string
  disabled?: boolean
}) {
  const { t } = useI18n()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [names, setNames] = useState<Record<string, string>>({})

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setError(null)
    setBusy(true)
    const next = [...value]
    const nextNames = { ...names }
    try {
      for (const f of Array.from(files).slice(0, max - value.length)) {
        try {
          const path = await uploadRespondentFile(surveyId, f)
          next.push(path)
          nextNames[path] = f.name
        } catch (e) {
          const msg = e instanceof Error ? e.message : ''
          setError(
            msg === 'too large'
              ? t('sv.file.tooLarge', { mb: MAX_UPLOAD_MB })
              : msg === 'bad type'
                ? t('sv.file.badType')
                : t('sv.file.failed')
          )
        }
      }
    } finally {
      setBusy(false)
      setNames(nextNames)
      onChange(next)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div className='space-y-2'>
      {value.map((p) => (
        <div
          key={p}
          className='flex items-center gap-2 rounded-lg border px-3 py-2 text-sm'
        >
          <FileText className='size-4 shrink-0 text-muted-foreground' />
          <span className='min-w-0 flex-1 truncate'>
            {names[p] ?? p.split('/').pop()}
          </span>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-7'
            aria-label={t('sv.file.remove')}
            onClick={() => onChange(value.filter((x) => x !== p))}
          >
            <X className='size-4' />
          </Button>
        </div>
      ))}
      {value.length < max && (
        <>
          <input
            ref={ref}
            type='file'
            accept={UPLOAD_ACCEPT}
            multiple={max - value.length > 1}
            className='hidden'
            onChange={(e) => void pick(e.target.files)}
          />
          <Button
            type='button'
            variant='outline'
            disabled={busy || disabled}
            onClick={() => ref.current?.click()}
          >
            {busy ? <Loader2 className='animate-spin' /> : <Paperclip />}
            {busy ? t('sv.file.uploading') : t('sv.file.add')}
          </Button>
        </>
      )}
      <p className='text-xs text-muted-foreground'>
        {t('sv.file.hint', { mb: MAX_UPLOAD_MB, n: max })}
      </p>
      {error && <p className='text-sm text-destructive'>{error}</p>}
    </div>
  )
}
