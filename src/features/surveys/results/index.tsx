import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { th } from 'date-fns/locale'
import { toPng } from 'html-to-image'
import {
  FileSpreadsheet,
  FileText,
  ImageDown,
  Loader2,
  RefreshCw,
  Star,
  Store,
  Trash2,
  X,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { LOCALE_SHORT, toLocale } from '@/lib/i18n/locales'
import { downloadXlsx } from '@/lib/xlsx'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  signedUploadUrls,
  type Survey,
  type SurveyResponse,
  useDeleteResponse,
  useSurveyResponses,
} from '../data/api'
import {
  allQuestions,
  answerText,
  type FileAnswer,
  isAnswered,
  isChoiceType,
  isNumericType,
  liveChoices,
  OTHER,
  type Question,
  TYPE_LABEL,
} from '../data/schema'
import {
  type AnswerFilter,
  applyFilters,
  excelRows,
  type Filters,
  perDay,
  type QuestionStat,
  questionStat,
} from '../data/stats'

const fmt = (n: number) => n.toLocaleString('th-TH')
const fmtAvg = (n: number | null) =>
  n === null ? '–' : n.toLocaleString('th-TH', { maximumFractionDigits: 2 })
const when = (iso: string) =>
  format(new Date(iso), 'd MMM yy HH:mm', { locale: th })
const shortDay = (day: string) =>
  format(new Date(day + 'T00:00:00'), 'd MMM', { locale: th })

export function SurveyResults({ survey }: { survey: Survey }) {
  const responses = useSurveyResponses(survey.id)
  const [filters, setFilters] = useState<Filters>({})
  const def = survey.definition
  const rows = useMemo(
    () => applyFilters(def, responses.data ?? [], filters),
    [def, responses.data, filters]
  )
  const total = responses.data?.length ?? 0
  const summaryRef = useRef<HTMLDivElement>(null)
  const [savingPng, setSavingPng] = useState(false)

  const exportExcel = () => {
    const stamp = format(new Date(), 'yyyyMMdd-HHmm')
    downloadXlsx(
      `${(survey.title || 'survey').replace(/[\\/:*?"<>|]+/g, '-')}-${stamp}`,
      'คำตอบ',
      excelRows(def, rows)
    )
  }

  const savePng = async () => {
    if (!summaryRef.current) return
    setSavingPng(true)
    try {
      const bg = getComputedStyle(document.body).backgroundColor || '#ffffff'
      const url = await toPng(summaryRef.current, {
        pixelRatio: 2,
        backgroundColor: bg,
        cacheBust: true,
        // signed file links and thumbnails are skipped (they may not load cross-origin)
        filter: (n) =>
          !(n instanceof HTMLElement && n.dataset.noPng === 'true'),
      })
      const a = document.createElement('a')
      a.href = url
      a.download = `สรุป-${(survey.title || 'survey').replace(/[\\/:*?"<>|]+/g, '-')}.png`
      a.click()
    } catch {
      toast.error('บันทึกรูปไม่สำเร็จ')
    } finally {
      setSavingPng(false)
    }
  }

  if (responses.isLoading)
    return (
      <div className='space-y-3'>
        <Skeleton className='h-24' />
        <Skeleton className='h-48' />
      </div>
    )
  if (responses.error)
    return <p className='text-destructive'>{responses.error.message}</p>

  return (
    <div className='mx-auto flex w-full max-w-4xl flex-col gap-4'>
      <FilterBar survey={survey} filters={filters} onChange={setFilters} />

      <Tabs defaultValue='summary' className='gap-4'>
        <div className='flex flex-wrap items-center gap-2'>
          <TabsList>
            <TabsTrigger value='summary'>สรุปภาพรวม</TabsTrigger>
            <TabsTrigger value='each'>รายคน</TabsTrigger>
          </TabsList>
          <span className='text-sm text-muted-foreground'>
            {rows.length === total
              ? `${fmt(total)} คำตอบ`
              : `แสดง ${fmt(rows.length)} จาก ${fmt(total)} คำตอบ`}
          </span>
          <div className='ms-auto flex flex-wrap gap-2'>
            <Button
              variant='outline'
              size='sm'
              onClick={() => responses.refetch()}
              disabled={responses.isFetching}
            >
              <RefreshCw
                className={responses.isFetching ? 'animate-spin' : ''}
              />
              รีเฟรช
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={exportExcel}
              disabled={!rows.length}
            >
              <FileSpreadsheet /> Excel
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={() => void savePng()}
              disabled={savingPng || !rows.length}
            >
              {savingPng ? <Loader2 className='animate-spin' /> : <ImageDown />}
              บันทึกสรุปเป็นรูป
            </Button>
          </div>
        </div>

        <TabsContent value='summary'>
          {rows.length === 0 ? (
            <Empty total={total} />
          ) : (
            <div
              ref={summaryRef}
              className='flex flex-col gap-4 bg-background p-1'
            >
              <Overview survey={survey} rows={rows} filters={filters} />
              {allQuestions(def)
                .filter(
                  (q) =>
                    !q.deleted ||
                    rows.some((r) => isAnswered(q, r.answers[q.id]))
                )
                .map((q, i) => (
                  <QuestionSummary key={q.id} q={q} index={i} rows={rows} />
                ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value='each'>
          {rows.length === 0 ? (
            <Empty total={total} />
          ) : (
            <EachResponse survey={survey} rows={rows} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Empty({ total }: { total: number }) {
  return (
    <Card>
      <CardContent className='py-12 text-center text-muted-foreground'>
        {total
          ? 'ไม่มีคำตอบที่ตรงกับตัวกรอง'
          : 'ยังไม่มีคนตอบ แชร์ลิงก์หรือ QR ในแท็บ "แชร์ลิงก์ / QR"'}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------- filters

const NONE = '__none'

function FilterBar({
  survey,
  filters,
  onChange,
}: {
  survey: Survey
  filters: Filters
  onChange: (f: Filters) => void
}) {
  const filterable = allQuestions(survey.definition).filter(
    (q) => isChoiceType(q.type) || isNumericType(q.type)
  )
  const fq = filterable.find((q) => q.id === filters.answer?.question_id)
  const setAnswer = (answer: AnswerFilter | undefined) =>
    onChange({ ...filters, answer })
  const any = filters.from || filters.to || filters.answer

  return (
    <Card className='py-3'>
      <CardContent className='flex flex-wrap items-end gap-3 px-3'>
        <label className='space-y-1 text-sm'>
          <span className='text-muted-foreground'>ตั้งแต่วันที่</span>
          <Input
            type='date'
            className='h-9 w-40'
            value={filters.from ?? ''}
            onChange={(e) =>
              onChange({ ...filters, from: e.target.value || undefined })
            }
          />
        </label>
        <label className='space-y-1 text-sm'>
          <span className='text-muted-foreground'>ถึงวันที่</span>
          <Input
            type='date'
            className='h-9 w-40'
            value={filters.to ?? ''}
            onChange={(e) =>
              onChange({ ...filters, to: e.target.value || undefined })
            }
          />
        </label>
        <div className='space-y-1 text-sm'>
          <span className='text-muted-foreground'>กรองตามคำตอบ</span>
          <div className='flex flex-wrap gap-2'>
            <Select
              value={fq?.id ?? NONE}
              onValueChange={(id) => {
                if (id === NONE) return setAnswer(undefined)
                const q = filterable.find((x) => x.id === id)!
                setAnswer(
                  isChoiceType(q.type)
                    ? {
                        question_id: id,
                        kind: 'choice',
                        value: liveChoices(q.options)[0]?.id ?? OTHER,
                      }
                    : { question_id: id, kind: 'range' }
                )
              }}
            >
              <SelectTrigger size='sm' className='w-56'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>ไม่กรอง</SelectItem>
                {filterable.map((q) => (
                  <SelectItem key={q.id} value={q.id}>
                    {q.title || TYPE_LABEL[q.type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fq && filters.answer?.kind === 'choice' && (
              <Select
                value={filters.answer.value}
                onValueChange={(value) =>
                  setAnswer({ question_id: fq.id, kind: 'choice', value })
                }
              >
                <SelectTrigger size='sm' className='w-48'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(fq.options ?? []).map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                      {o.deleted ? ' (ลบแล้ว)' : ''}
                    </SelectItem>
                  ))}
                  {fq.allow_other && (
                    <SelectItem value={OTHER}>อื่นๆ</SelectItem>
                  )}
                </SelectContent>
              </Select>
            )}
            {fq && filters.answer?.kind === 'range' && (
              <div className='flex items-center gap-1'>
                <Input
                  type='number'
                  placeholder='ตั้งแต่'
                  className='h-8 w-24'
                  value={filters.answer.min ?? ''}
                  onChange={(e) =>
                    setAnswer({
                      ...(filters.answer as Extract<
                        AnswerFilter,
                        { kind: 'range' }
                      >),
                      min:
                        e.target.value === ''
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                />
                <span>–</span>
                <Input
                  type='number'
                  placeholder='ถึง'
                  className='h-8 w-24'
                  value={filters.answer.max ?? ''}
                  onChange={(e) =>
                    setAnswer({
                      ...(filters.answer as Extract<
                        AnswerFilter,
                        { kind: 'range' }
                      >),
                      max:
                        e.target.value === ''
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                />
              </div>
            )}
          </div>
        </div>
        {any && (
          <Button variant='ghost' size='sm' onClick={() => onChange({})}>
            <X /> ล้างตัวกรอง
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------- summary

function Overview({
  survey,
  rows,
  filters,
}: {
  survey: Survey
  rows: SurveyResponse[]
  filters: Filters
}) {
  const days = perDay(rows)
  const filterText = [
    filters.from && `ตั้งแต่ ${filters.from}`,
    filters.to && `ถึง ${filters.to}`,
    filters.answer && 'กรองตามคำตอบ',
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Card>
      <CardHeader>
        <CardTitle>{survey.title}</CardTitle>
        <CardDescription>
          {fmt(rows.length)} คำตอบ · ล่าสุด{' '}
          {when(rows[rows.length - 1].created_at)}
          {filterText && ` · ${filterText}`}
        </CardDescription>
      </CardHeader>
      {days.length > 1 && (
        <CardContent>
          <div className='h-48'>
            <ResponsiveContainer width='100%' height='100%'>
              <BarChart data={days} margin={{ left: -20, right: 8 }}>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray='3 3'
                  className='stroke-muted'
                />
                <XAxis
                  dataKey='day'
                  tickFormatter={shortDay}
                  fontSize={12}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  labelFormatter={(d) => shortDay(String(d))}
                  formatter={(v) => [fmt(Number(v)), 'คำตอบ']}
                />
                <Bar
                  dataKey='n'
                  fill='var(--chart-1, #2563eb)'
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      )}
    </Card>
  )
}

function QuestionSummary({
  q,
  index,
  rows,
}: {
  q: Question
  index: number
  rows: SurveyResponse[]
}) {
  const stat = questionStat(q, rows)
  return (
    <Card>
      <CardHeader>
        <CardTitle className='text-base leading-snug'>
          {index + 1}. {q.title || 'ไม่มีชื่อ'}
          {q.deleted && (
            <span className='ms-2 rounded bg-muted px-1.5 py-0.5 text-xs font-normal text-muted-foreground'>
              ลบแล้ว
            </span>
          )}
        </CardTitle>
        <CardDescription>
          {TYPE_LABEL[q.type]} · ตอบ {fmt(stat.answered)} จาก {fmt(rows.length)}{' '}
          คน
        </CardDescription>
      </CardHeader>
      <CardContent>
        <StatBody q={q} stat={stat} />
      </CardContent>
    </Card>
  )
}

function Bars({
  items,
}: {
  items: {
    key: string
    label: string
    n: number
    pct: number
    muted?: boolean
  }[]
}) {
  return (
    <div className='space-y-2'>
      {items.map((it) => (
        <div key={it.key} className='space-y-1'>
          <div className='flex justify-between gap-3 text-sm'>
            <span
              className={it.muted ? 'text-muted-foreground line-through' : ''}
            >
              {it.label}
            </span>
            <span className='shrink-0 text-muted-foreground tabular-nums'>
              {fmt(it.n)} ({it.pct}%)
            </span>
          </div>
          <div className='h-2.5 overflow-hidden rounded-full bg-muted'>
            <div
              className='h-full rounded-full bg-primary'
              style={{ width: `${it.pct}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function StatBody({ q, stat }: { q: Question; stat: QuestionStat }) {
  if (stat.answered === 0)
    return <p className='text-sm text-muted-foreground'>ยังไม่มีคนตอบข้อนี้</p>
  switch (stat.kind) {
    case 'choice':
      return (
        <div className='space-y-4'>
          <Bars
            items={[...stat.items]
              .sort((a, b) => (q.type === 'multi' ? b.n - a.n : 0))
              .map((i) => ({
                key: i.id,
                label: i.label,
                n: i.n,
                pct: i.pct,
                muted: i.deleted,
              }))}
          />
          {q.type === 'multi' && (
            <p className='text-xs text-muted-foreground'>
              % คิดจากคนที่ตอบข้อนี้ (เลือกได้หลายข้อ รวมอาจเกิน 100%)
            </p>
          )}
          {stat.others.length > 0 && (
            <TextList title='คำตอบ "อื่นๆ"' items={stat.others} />
          )}
        </div>
      )
    case 'number':
      return (
        <div className='space-y-4'>
          <div className='flex flex-wrap items-baseline gap-x-6 gap-y-1'>
            <div className='flex items-baseline gap-1.5'>
              {q.type === 'stars' && (
                <Star className='size-6 fill-amber-400 text-amber-400' />
              )}
              <span className='text-3xl font-bold tabular-nums'>
                {fmtAvg(stat.avg)}
              </span>
              <span className='text-sm text-muted-foreground'>
                ค่าเฉลี่ย
                {q.type !== 'number'
                  ? ` จาก ${q.scale_max ?? (q.type === 'stars' ? 5 : 10)}`
                  : ''}
              </span>
            </div>
            <span className='text-sm text-muted-foreground'>
              ต่ำสุด {fmtAvg(stat.min)} · สูงสุด {fmtAvg(stat.max)}
            </span>
          </div>
          {stat.dist.length > 0 && (
            <Bars
              items={[...stat.dist].reverse().map((d) => ({
                key: String(d.value),
                label:
                  q.type === 'stars'
                    ? `${'★'.repeat(d.value)} (${d.value})`
                    : String(d.value),
                n: d.n,
                pct: d.pct,
              }))}
            />
          )}
        </div>
      )
    case 'grid':
      return (
        <div className='space-y-2'>
          {stat.rows.map((r) => (
            <div key={r.id} className='space-y-1'>
              <div className='flex justify-between gap-3 text-sm'>
                <span
                  className={
                    r.deleted ? 'text-muted-foreground line-through' : ''
                  }
                >
                  {r.label}
                </span>
                <span className='shrink-0 tabular-nums'>
                  <b>{fmtAvg(r.avg)}</b>
                  <span className='text-muted-foreground'>
                    {' '}
                    / {stat.max} · {fmt(r.n)} คน
                  </span>
                </span>
              </div>
              <div className='h-2.5 overflow-hidden rounded-full bg-muted'>
                <div
                  className='h-full rounded-full bg-primary'
                  style={{ width: `${r.avg ? (r.avg / stat.max) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )
    case 'text':
      return (
        <TextList
          items={stat.items.map((i) => i.text)}
          times={stat.items.map((i) => i.at)}
        />
      )
    case 'file':
      return <FileThumbs files={stat.files} />
  }
}

function TextList({
  title,
  items,
  times,
}: {
  title?: string
  items: string[]
  times?: string[]
}) {
  return (
    <div className='space-y-1.5'>
      {title && <p className='text-sm font-medium'>{title}</p>}
      <div className='max-h-80 space-y-1.5 overflow-y-auto pe-1'>
        {items.map((t, i) => (
          <div
            key={i}
            className='rounded-lg bg-muted/60 px-3 py-2 text-sm whitespace-pre-line'
          >
            {t}
            {times?.[i] && (
              <span className='mt-1 block text-xs text-muted-foreground'>
                {when(times[i])}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function useSigned(paths: string[]) {
  const [urls, setUrls] = useState<Map<string, string>>(new Map())
  const key = paths.join('|')
  useEffect(() => {
    let alive = true
    const list = key ? key.split('|') : []
    signedUploadUrls(list.slice(0, 200))
      .then((m) => alive && setUrls(m))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [key])
  return urls
}

const isImagePath = (p: string) => /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(p)

function FileThumbs({
  files,
}: {
  files: { id: string; at: string; paths: string[] }[]
}) {
  const all = files.flatMap((f) => f.paths)
  const urls = useSigned(all)
  return (
    <div data-no-png='true' className='flex flex-wrap gap-2'>
      {all.map((p) => (
        <FileThumb key={p} path={p} url={urls.get(p)} />
      ))}
    </div>
  )
}

function FileThumb({ path, url }: { path: string; url?: string }) {
  return (
    <a
      href={url}
      target='_blank'
      rel='noreferrer'
      className='flex size-24 items-center justify-center overflow-hidden rounded-lg border bg-muted'
      title={path.split('/').pop()}
    >
      {url && isImagePath(path) ? (
        <img
          src={url}
          alt=''
          className='size-full object-cover'
          loading='lazy'
        />
      ) : (
        <FileText className='size-8 text-muted-foreground' />
      )}
    </a>
  )
}

// ---------------------------------------------------------------- each response

function EachResponse({
  survey,
  rows,
}: {
  survey: Survey
  rows: SurveyResponse[]
}) {
  const ordered = useMemo(() => [...rows].reverse(), [rows])
  const [i, setI] = useState(0)
  const [deleting, setDeleting] = useState<SurveyResponse | null>(null)
  const del = useDeleteResponse(survey.id)
  const at = Math.min(i, ordered.length - 1)
  const r = ordered[at]
  const qs = allQuestions(survey.definition)
  const files = qs
    .filter((q) => q.type === 'file')
    .flatMap((q) => (r?.answers[q.id] as FileAnswer | undefined) ?? [])
  const urls = useSigned(files)

  if (!r) return null
  return (
    <Card>
      <CardHeader className='flex flex-row flex-wrap items-center gap-2'>
        <div className='me-auto'>
          <CardTitle className='text-base'>
            คำตอบที่ {fmt(ordered.length - at)} จาก {fmt(ordered.length)}
          </CardTitle>
          <CardDescription>
            {when(r.created_at)} · ภาษา {LOCALE_SHORT[toLocale(r.locale)]}
          </CardDescription>
          {r.shop && (
            <p className='mt-1 flex items-center gap-1.5 text-sm font-medium'>
              <Store className='size-4 text-muted-foreground' />
              {r.shop}
              <span className='text-xs font-normal text-muted-foreground'>
                (ตอบจากลิงก์ในอีเมล)
              </span>
            </p>
          )}
        </div>
        <Button
          variant='outline'
          size='sm'
          disabled={at === 0}
          onClick={() => setI(at - 1)}
        >
          ใหม่กว่า
        </Button>
        <Button
          variant='outline'
          size='sm'
          disabled={at === ordered.length - 1}
          onClick={() => setI(at + 1)}
        >
          เก่ากว่า
        </Button>
        <Button
          variant='outline'
          size='sm'
          className='text-destructive'
          onClick={() => setDeleting(r)}
        >
          <Trash2 /> ลบคำตอบนี้
        </Button>
      </CardHeader>
      <CardContent className='space-y-4'>
        {qs
          .filter((q) => !q.deleted || r.answers[q.id] !== undefined)
          .map((q) => {
            const a = r.answers[q.id]
            return (
              <div key={q.id} className='space-y-1 border-b pb-3 last:border-0'>
                <p className='text-sm font-medium'>
                  {q.title || 'ไม่มีชื่อ'}
                  {q.deleted && (
                    <span className='ms-1 text-xs text-muted-foreground'>
                      (ลบแล้ว)
                    </span>
                  )}
                </p>
                {a === undefined ? (
                  <p className='text-sm text-muted-foreground'>
                    — ไม่ได้ตอบ / ไม่ได้เห็นข้อนี้
                  </p>
                ) : q.type === 'file' ? (
                  <div className='flex flex-wrap gap-2'>
                    {(a as FileAnswer).map((p) => (
                      <FileThumb key={p} path={p} url={urls.get(p)} />
                    ))}
                  </div>
                ) : q.type === 'stars' ? (
                  <p className='text-sm'>
                    {'★'.repeat(a as number)}
                    <span className='text-muted-foreground'>
                      {'☆'.repeat(
                        Math.max(0, (q.scale_max ?? 5) - (a as number))
                      )}{' '}
                      ({a as number})
                    </span>
                  </p>
                ) : (
                  <p className='text-sm whitespace-pre-line'>
                    {answerText(q, a)}
                  </p>
                )}
              </div>
            )
          })}
      </CardContent>
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='ลบคำตอบนี้?'
        desc='คำตอบและไฟล์ที่แนบจะถูกลบถาวร ใช้กับคำตอบขยะหรือทดสอบ'
        destructive
        confirmText='ลบ'
        isLoading={del.isPending}
        handleConfirm={() => {
          if (!deleting) return
          const paths = qs
            .filter((q) => q.type === 'file')
            .flatMap(
              (q) => (deleting.answers[q.id] as FileAnswer | undefined) ?? []
            )
          del.mutate(
            { id: deleting.id, files: paths },
            {
              onSuccess: () => {
                toast.success('ลบแล้ว')
                setDeleting(null)
              },
              onError: (e) => toast.error(e.message),
            }
          )
        }}
      />
    </Card>
  )
}
