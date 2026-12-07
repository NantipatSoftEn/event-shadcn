import { useEffect, useState } from 'react'
import { ImageUp, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { type SlipCheck, friendlyError, useSubmitSlip } from '../api'
import { DevSlipToggle } from '../dev-slip'
import { type PayChoice, type PaymentSummary, plannedAmount } from '../payment'
import { PayChoiceBox } from './pay-choice'

type Props = {
  /** the booking's pay token */
  token: string
  bookingNo: string
  summary: PaymentSummary
  dueAt: string | null
  /** why the previous slip was rejected, shown above the form */
  initialFailure?: string
  /** called when the slip is accepted for now (counted, confirmed or waiting for an admin) */
  onDone: (check: SlipCheck) => void
}

/** Upload a transfer slip for a booking (done screen and pay page). */
export function SlipForm({
  token,
  bookingNo,
  summary,
  dueAt,
  initialFailure,
  onDone,
}: Props) {
  const [choice, setChoice] = useState<PayChoice>('full')
  const [typed, setTyped] = useState('')
  const [tried, setTried] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const submit = useSubmitSlip()
  const { t, money, locale, server } = useI18n()
  const [failure, setFailure] = useState<string | null>(initialFailure ?? null)

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview]
  )

  const plan = plannedAmount(choice, typed, summary, t, locale)

  const send = (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (plan.error) return toast.error(plan.error)
    if (!file) return toast.error(t('sf.needSlip'))
    if (file.size > 8 * 1024 * 1024) return toast.error(t('sf.tooBig'))
    submit.mutate(
      { token, folder: bookingNo, file, amount: plan.amount || null },
      {
        onSuccess: (check) => {
          const msg = server(check.message)
          if (check.cancelled) {
            toast.error(t('sf.cancelled', { msg }))
            onDone(check)
            return
          }
          if (check.rejected) {
            setFailure(
              check.attempts_left != null &&
                check.payment?.status === 'pending_payment'
                ? t('pr.attemptsLeft', { msg, n: check.attempts_left })
                : msg
            )
            setFile(null)
            setPreview(null)
            onDone(check)
            return
          }
          if (check.confirmed) toast.success(t('sf.confirmed'))
          else if (check.counted) toast.success(t('sf.counted'))
          else if (check.result === 'failed')
            toast.error(t('sf.failed', { msg }))
          else toast.success(t('sf.sent'))
          setFile(null)
          setPreview(null)
          setTyped('')
          setTried(false)
          onDone(check)
        },
        onError: (err) => toast.error(friendlyError(err.message, locale)),
      }
    )
  }

  return (
    <form onSubmit={send} className='grid gap-3'>
      {failure && (
        <div
          role='alert'
          className='rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'
        >
          <div className='font-semibold'>{t('sf.rejectedTitle')}</div>
          <div>{failure}</div>
          <div className='mt-1 text-xs'>{t('sf.retryHint')}</div>
        </div>
      )}
      <PayChoiceBox
        id={`sl-${token.slice(0, 6)}`}
        summary={summary}
        dueAt={dueAt}
        choice={choice}
        onChoice={setChoice}
        typed={typed}
        onTyped={setTyped}
        showError={tried}
      />
      {summary.minPercent == null && (
        <div className='flex items-baseline justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm'>
          <span>{t('bank.payDue')}</span>
          <span className='text-lg font-bold tabular-nums'>
            {money(summary.remaining)}
          </span>
        </div>
      )}
      <label
        htmlFor={`sl-file-${token.slice(0, 6)}`}
        className='flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-3 text-sm text-muted-foreground hover:bg-muted/50'
      >
        {preview ? (
          <img
            src={preview}
            alt={t('sf.previewAlt')}
            className='max-h-56 rounded object-contain'
          />
        ) : (
          <>
            <ImageUp className='size-6' />
            {t('sf.tapPick')}
          </>
        )}
      </label>
      <input
        id={`sl-file-${token.slice(0, 6)}`}
        type='file'
        accept='image/*'
        className='sr-only'
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null
          setFile(f)
          setPreview(f ? URL.createObjectURL(f) : null)
          if (f) setFailure(null)
          e.target.value = ''
        }}
      />
      <DevSlipToggle />
      <Button type='submit' size='lg' disabled={submit.isPending}>
        {submit.isPending && <Loader2 className='animate-spin' />}
        {t('sf.send')}
      </Button>
    </form>
  )
}
