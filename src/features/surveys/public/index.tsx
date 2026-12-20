import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
} from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { visitorId } from '@/lib/page-views'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LocaleSwitch } from '@/features/booking/components/locale-switch'
import {
  answeredOnDevice,
  markAnsweredOnDevice,
  type PublicSurvey,
  submitSurvey,
  useInviteState,
  usePublicSurvey,
} from '../data/api'
import {
  type Answer,
  type Answers,
  answersToSend,
  nextTarget,
  type Problem,
  sectionProblems,
  SUBMIT,
  visibleQuestions,
} from '../data/schema'
import { themeStyle } from '../theme'
import { QuestionCard } from './question-input'

/** /survey/<code>: anyone with the link answers, no sign-in. */
export function PublicSurveyPage({
  code,
  invite = null,
}: {
  code: string
  /** token from a shop's personal email link */
  invite?: string | null
}) {
  const { t } = useI18n()
  const q = usePublicSurvey(code)
  const inv = useInviteState(code, invite)

  if (q.isLoading || (invite && inv.isLoading))
    return (
      <Shell>
        <Skeleton className='h-40 w-full rounded-xl' />
        <Skeleton className='h-28 w-full rounded-xl' />
        <Skeleton className='h-28 w-full rounded-xl' />
      </Shell>
    )
  if (!q.data)
    return (
      <Shell>
        <Notice title={t('sv.notFound.title')} desc={t('sv.notFound.desc')} />
      </Shell>
    )
  return (
    <SurveyForm
      survey={q.data}
      code={code}
      invite={inv.data ? invite : null}
      inviteAnswered={inv.data === 'answered'}
    />
  )
}

function Shell({
  children,
  style,
}: {
  children: React.ReactNode
  style?: React.CSSProperties
}) {
  return (
    <div className='min-h-svh bg-muted/40' style={style}>
      <div className='mx-auto flex max-w-2xl flex-col gap-4 px-3 py-4 sm:px-4 sm:py-8'>
        <div className='flex justify-end'>
          <LocaleSwitch />
        </div>
        {children}
      </div>
    </div>
  )
}

function Notice({
  title,
  desc,
  icon,
}: {
  title: string
  desc?: string | null
  icon?: React.ReactNode
}) {
  return (
    <div className='flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-12 text-center shadow-xs'>
      {icon}
      <h1 className='text-xl font-semibold'>{title}</h1>
      {desc && (
        <p className='max-w-md whitespace-pre-line text-muted-foreground'>
          {desc}
        </p>
      )}
    </div>
  )
}

function Header({
  survey,
  showDesc,
}: {
  survey: PublicSurvey
  showDesc: boolean
}) {
  const { t, date } = useI18n()
  return (
    <div className='overflow-hidden rounded-xl border bg-card shadow-xs'>
      {survey.cover_url ? (
        <img
          src={survey.cover_url}
          alt=''
          className='aspect-[3/1] w-full object-cover'
        />
      ) : (
        <div className='h-2 bg-primary' />
      )}
      <div className='space-y-3 p-4 sm:p-6'>
        {survey.show_event_logo &&
          (survey.event_logo_url || survey.event_name) && (
            <div className='flex items-center gap-2'>
              {survey.event_logo_url && (
                <img
                  src={survey.event_logo_url}
                  alt=''
                  className='size-9 rounded-md object-contain'
                />
              )}
              {survey.event_name && (
                <span className='text-sm font-medium text-muted-foreground'>
                  {survey.event_name}
                </span>
              )}
            </div>
          )}
        <h1 className='text-2xl leading-tight font-bold whitespace-pre-line'>
          {survey.title}
        </h1>
        {showDesc && survey.description && (
          <p className='whitespace-pre-line text-muted-foreground'>
            {survey.description}
          </p>
        )}
        {showDesc && (
          <p className='text-xs text-muted-foreground'>
            {t('sv.anonymous')}
            {survey.closes_at &&
              ` · ${t('sv.closesAt', { date: date(survey.closes_at, 'dateTime') })}`}
          </p>
        )}
      </div>
    </div>
  )
}

function SurveyForm({
  survey,
  code,
  invite,
  inviteAnswered,
}: {
  survey: PublicSurvey
  code: string
  /** a valid personal link: one answer per link instead of per device */
  invite: string | null
  inviteAnswered: boolean
}) {
  const { t, date, locale } = useI18n()
  const def = survey.definition
  const style = themeStyle(survey.theme_color)
  const isPreview = survey.status === 'draft'

  const [path, setPath] = useState<number[]>([0])
  const [answers, setAnswers] = useState<Answers>({})
  const [problems, setProblems] = useState<Record<string, Problem>>({})
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [already] = useState(() =>
    invite
      ? inviteAnswered
      : survey.one_per_device && !isPreview && answeredOnDevice(survey.id)
  )

  const index = path[path.length - 1]
  const section = def.sections[index]
  const questions = useMemo(
    () => (section ? visibleQuestions(def, section, answers) : []),
    [def, section, answers]
  )
  const target = section ? nextTarget(def, index, answers) : SUBMIT
  const isLast = target === SUBMIT

  if (done)
    return (
      <Shell style={style}>
        <Header survey={survey} showDesc={false} />
        <Notice
          icon={<CheckCircle2 className='size-12 text-primary' />}
          title={t('sv.thanks.title')}
          desc={survey.thank_you_text || t('sv.thanks.desc')}
        />
      </Shell>
    )

  if (already)
    return (
      <Shell style={style}>
        <Header survey={survey} showDesc={false} />
        <Notice
          icon={<CheckCircle2 className='size-12 text-primary' />}
          title={t('sv.already')}
          desc={survey.thank_you_text}
        />
      </Shell>
    )

  const blocked =
    survey.blocked && survey.blocked !== 'draft' ? survey.blocked : null
  if (blocked || (!isPreview && !def.sections.length))
    return (
      <Shell style={style}>
        <Header survey={survey} showDesc={false} />
        <Notice
          icon={<Lock className='size-10 text-muted-foreground' />}
          title={
            blocked === 'not_yet' && survey.opens_at
              ? t('sv.blocked.not_yet', {
                  date: date(survey.opens_at, 'dateTime'),
                })
              : t(`sv.blocked.${blocked ?? 'draft'}`)
          }
          desc={
            blocked === 'closed' || blocked === 'ended'
              ? survey.closed_text
              : null
          }
        />
      </Shell>
    )

  const setAnswer = (qid: string, v: Answer | undefined) => {
    setAnswers((a) => ({ ...a, [qid]: v }))
    if (problems[qid])
      setProblems((p) => {
        const n = { ...p }
        delete n[qid]
        return n
      })
  }

  const check = () => {
    const found = sectionProblems(def, section, answers)
    setProblems(found)
    const first = questions.find((q) => found[q.id])
    if (first) {
      document
        .getElementById(`q-${first.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      toast.error(t('sv.err.fix'))
      return false
    }
    return true
  }

  const goNext = () => {
    if (!check()) return
    const i = def.sections.findIndex((s) => s.id === target)
    if (i < 0) return
    setPath((p) => [...p, i])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goBack = () => {
    setProblems({})
    setPath((p) => (p.length > 1 ? p.slice(0, -1) : p))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const send = async () => {
    if (!check()) return
    if (isPreview) {
      toast.info(t('sv.preview'))
      return
    }
    setSending(true)
    try {
      await submitSurvey({
        code,
        answers: answersToSend(def, path, answers),
        device: survey.one_per_device ? visitorId() : null,
        locale,
        invite,
      })
      if (!invite) markAnsweredOnDevice(survey.id)
      setDone(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      if (msg.includes('already answered')) {
        if (!invite) markAnsweredOnDevice(survey.id)
        toast.error(t('sv.already'))
      } else if (msg.includes('too many')) toast.error(t('sv.err.tooMany'))
      else if (msg.includes('not open')) toast.error(t('sv.err.closed'))
      else toast.error(t('sv.err.send'))
    } finally {
      setSending(false)
    }
  }

  // progress: sections done on this path vs. the furthest it can still go
  const progress = Math.round(
    ((path.length - (isLast ? 0 : 1)) /
      Math.max(path.length, path.length + countAhead(def, index, answers))) *
      100
  )

  return (
    <Shell style={style}>
      {isPreview && (
        <div className='rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100'>
          {t('sv.preview')}
        </div>
      )}
      <Header survey={survey} showDesc={path.length === 1} />
      {def.sections.length > 1 && (
        <div
          className='h-1.5 overflow-hidden rounded-full bg-muted'
          role='progressbar'
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className='h-full rounded-full bg-primary transition-all'
            style={{ width: `${Math.max(4, progress)}%` }}
          />
        </div>
      )}
      {section && (section.title || section.description) && (
        <div className='rounded-xl border-s-4 border-primary bg-card px-4 py-3 shadow-xs'>
          {section.title && (
            <h2 className='text-lg font-semibold whitespace-pre-line'>
              {section.title}
            </h2>
          )}
          {section.description && (
            <p className='text-sm whitespace-pre-line text-muted-foreground'>
              {section.description}
            </p>
          )}
        </div>
      )}
      {questions.map((q) => (
        <QuestionCard
          key={q.id}
          q={q}
          value={answers[q.id]}
          onChange={(v) => setAnswer(q.id, v)}
          problem={problems[q.id]}
          surveyId={survey.id}
          readOnly={isPreview}
        />
      ))}
      <div className='flex items-center justify-between gap-2 pb-8'>
        {path.length > 1 ? (
          <Button variant='outline' onClick={goBack} disabled={sending}>
            <ChevronLeft />
            {t('sv.back')}
          </Button>
        ) : (
          <span />
        )}
        {isLast ? (
          <Button onClick={() => void send()} disabled={sending} size='lg'>
            {sending && <Loader2 className='animate-spin' />}
            {sending ? t('sv.sending') : t('sv.submit')}
          </Button>
        ) : (
          <Button onClick={goNext} size='lg'>
            {t('sv.next')}
            <ChevronRight />
          </Button>
        )}
      </div>
    </Shell>
  )
}

/** Sections still ahead if the respondent keeps going (follows jumps as answered now). */
function countAhead(
  def: PublicSurvey['definition'],
  from: number,
  answers: Answers
) {
  let n = 0
  let i = from
  const seen = new Set<number>([from])
  for (;;) {
    const to = nextTarget(def, i, answers)
    if (to === SUBMIT) return n
    const j = def.sections.findIndex((s) => s.id === to)
    if (j < 0 || seen.has(j)) return n
    seen.add(j)
    n++
    i = j
  }
}
