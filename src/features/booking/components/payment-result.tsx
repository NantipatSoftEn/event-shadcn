import { useState } from 'react'
import {
  CircleAlert,
  CircleCheck,
  Clock,
  Copy,
  ExternalLink,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import type { SlipCheck } from '../api'
import { dueText, payLink, summarize } from '../payment'
import { SlipForm } from './slip-form'

/** The customer's pay page link with a copy button. */
export function PayLinkBox({ token }: { token: string }) {
  const url = payLink(window.location.origin, token)
  const { t } = useI18n()
  return (
    <div className='grid gap-2 rounded-xl border bg-muted/40 p-3 text-start text-sm'>
      <div className='font-medium'>{t('pr.linkTitle')}</div>
      <div className='font-mono text-xs break-all text-muted-foreground'>
        {url}
      </div>
      <div className='flex gap-2'>
        <Button
          type='button'
          size='sm'
          variant='outline'
          className='rounded-full'
          onClick={() =>
            navigator.clipboard
              .writeText(url)
              .then(() => toast.success(t('pr.linkCopied')))
              .catch(() => toast.error(t('copyFailed')))
          }
        >
          <Copy /> {t('pr.copyLink')}
        </Button>
        <Button asChild size='sm' variant='ghost' className='rounded-full'>
          <a href={url} target='_blank' rel='noreferrer'>
            <ExternalLink /> {t('pr.open')}
          </a>
        </Button>
      </div>
      <p className='text-xs text-muted-foreground'>{t('pr.linkKeep')}</p>
    </div>
  )
}

/**
 * What happened to the customer's slip and where their money stands: confirmed, partially paid,
 * still short of the minimum (send more right here), rejected (send again) or waiting for admins.
 */
export function PaymentResult({
  token,
  bookingNo,
  total,
  initial,
  noSlip = false,
  minPercent = null,
  dueAt = null,
  title,
  description = (t) => <p className='text-sm text-muted-foreground'>{t}</p>,
  onClose,
}: {
  token: string
  bookingNo: string
  total: number
  initial: SlipCheck | undefined
  /** booked without a slip: nothing paid yet, pay later through the link */
  noSlip?: boolean
  /** the event's installment minimum and due date, used until a slip result says otherwise */
  minPercent?: number | null
  dueAt?: string | null
  /** renders the heading (a DialogTitle inside a dialog) */
  title: (text: string) => React.ReactNode
  /** renders the explanation (a DialogDescription inside a dialog) */
  description?: (text: string) => React.ReactNode
  onClose: () => void
}) {
  const { t, money, locale, server } = useI18n()
  const [check, setCheck] = useState(initial)
  const [more, setMore] = useState(false)
  const p = check?.payment ?? null
  const s = summarize(
    p?.total ?? total,
    p?.paid ?? 0,
    p ? p.min_percent : minPercent
  )
  const cancelled = check?.cancelled === true
  const rejected = check?.rejected === true && !cancelled
  const status = p?.status
  const confirmed = status === 'confirmed' || check?.confirmed === true
  const partial = status === 'partially_paid'
  const belowMin = !rejected && status === 'pending_payment' && s.paid > 0
  const overpaid = status === 'awaiting_review' && s.overpaid > 0
  const due = dueText(p ? p.due_at : dueAt, locale)
  const msg = server(check?.message)
  const failed = cancelled || rejected
  const unpaid = noSlip && !check
  const attemptsLeft =
    check?.attempts_left != null && status === 'pending_payment'
      ? check.attempts_left
      : null

  const [heading, desc] = confirmed
    ? [t('pr.confirmed.h'), t('pr.confirmed.d')]
    : cancelled
      ? [t('pr.cancelled.h'), t('pr.cancelled.d', { msg })]
      : rejected
        ? [t('pr.rejected.h'), t('pr.rejected.d')]
        : partial
          ? [
              t('pr.partial.h'),
              due
                ? t('pr.partial.dDue', { amount: money(s.remaining), due })
                : t('pr.partial.d', { amount: money(s.remaining) }),
            ]
          : belowMin
            ? [
                t('pr.belowMin.h', { paid: money(s.paid) }),
                t('pr.belowMin.d', {
                  short: money(s.shortOfMin),
                  min: money(s.minAmount),
                }),
              ]
            : overpaid
              ? [
                  t('pr.overpaid.h'),
                  t('pr.overpaid.d', { amount: money(s.overpaid) }),
                ]
              : unpaid
                ? [
                    t('pr.unpaid.h'),
                    due
                      ? t('pr.unpaid.dDue', { amount: money(s.total), due })
                      : t('pr.unpaid.d', { amount: money(s.total) }),
                  ]
                : check?.result === 'failed'
                  ? [t('pr.sent.h'), t('pr.failed.d', { msg })]
                  : [t('pr.sent.h'), t('pr.waiting.d')]

  const Icon = failed
    ? CircleAlert
    : belowMin || unpaid
      ? Clock
      : partial
        ? Wallet
        : CircleCheck
  const tone = failed
    ? 'text-destructive'
    : belowMin || unpaid
      ? 'text-amber-500'
      : partial
        ? 'text-sky-500'
        : 'text-emerald-500'

  const showForm = rejected || belowMin || ((partial || unpaid) && more)

  return (
    <div className='grid justify-items-center gap-3 text-center'>
      <Icon className={`size-16 ${tone}`} />
      {title(heading)}
      {description(desc)}
      <div className='rounded-xl border bg-muted/40 px-6 py-3'>
        <div className='text-xs text-muted-foreground'>{t('pr.bookingNo')}</div>
        <div className='font-mono text-2xl font-bold'>{bookingNo}</div>
        <div className='text-sm text-muted-foreground'>
          {t('pr.total', { total: money(s.total) })}
          {s.paid > 0 && !confirmed && (
            <>
              {' · '}
              {t('pr.paidLeft', {
                paid: money(s.paid),
                left: money(s.remaining),
              })}
            </>
          )}
        </div>
      </div>
      {!cancelled && <PayLinkBox token={token} />}
      {showForm && (
        <div className='w-full text-start'>
          <SlipForm
            key={`${check?.attempts ?? ''}-${s.paid}`}
            token={token}
            bookingNo={bookingNo}
            summary={s}
            dueAt={p ? p.due_at : dueAt}
            initialFailure={
              rejected
                ? attemptsLeft != null
                  ? t('pr.attemptsLeft', { msg, n: attemptsLeft })
                  : msg
                : undefined
            }
            onDone={(c) => {
              setCheck(c)
              setMore(false)
            }}
          />
        </div>
      )}
      {(partial || unpaid) && !more && (
        <Button
          variant='outline'
          className='rounded-full'
          onClick={() => setMore(true)}
        >
          <Wallet /> {unpaid ? t('pr.attachNow') : t('pr.payRestNow')}
        </Button>
      )}
      <Button
        variant={showForm ? 'ghost' : 'default'}
        className='mt-2 rounded-full px-8'
        onClick={onClose}
      >
        {showForm ? t('pr.closeLater') : t('pr.done')}
      </Button>
    </div>
  )
}
