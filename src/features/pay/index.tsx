import { useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { AlertTriangle, Copy, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  type PayPage as PayPageData,
  payPageKey,
  usePayPage,
} from '@/features/booking/api'
import { BookingHeader } from '@/features/booking/components/booking-header'
import { PayLinkBox } from '@/features/booking/components/payment-result'
import { SlipForm } from '@/features/booking/components/slip-form'
import { dueText, isOverdue, summarize } from '@/features/booking/payment'
import { StatusBadge } from '@/features/events/components/status-badge'
import { LookupForm } from './lookup-form'

const route = getRouteApi('/pay/$token')

/** Customer "ชำระเพิ่ม" page, opened with the booking's secret link. */
export function PayPage() {
  const { token } = route.useParams()
  const { data, isLoading, error } = usePayPage(token)
  const { t } = useI18n()
  return (
    <Shell>
      {isLoading ? (
        <Skeleton className='h-96 rounded-xl' />
      ) : error || !data ? (
        <div className='grid gap-4 rounded-2xl border p-6'>
          <div>
            <h1 className='text-xl font-bold'>{t('pay.notFound.title')}</h1>
            <p className='text-sm text-muted-foreground'>
              {error?.message ?? t('pay.notFound.desc')}
            </p>
          </div>
          <LookupForm />
        </div>
      ) : (
        <PayView token={token} page={data} />
      )}
    </Shell>
  )
}

/** /pay: find the booking with booking no. + phone. */
export function PayLookup() {
  const { t } = useI18n()
  return (
    <Shell>
      <div className='grid gap-4 rounded-2xl border p-6'>
        <div>
          <h1 className='text-xl font-bold'>{t('pay.lookupTitle')}</h1>
          <p className='text-sm text-muted-foreground'>
            {t('book.lookupDesc')}
          </p>
        </div>
        <LookupForm />
      </div>
    </Shell>
  )
}

function PayView({ token, page: b }: { token: string; page: PayPageData }) {
  const qc = useQueryClient()
  const { t, money, num, locale, date } = useI18n()
  const ev = b.event
  const s = summarize(b.total_amount, b.paid_amount, ev.installment_min_percent)
  const due = dueText(ev.installment_due_at, locale)
  const overdue = isOverdue(ev.installment_due_at, b.status, s.paid, s.total)
  const canPay =
    s.remaining > 0 &&
    [
      'pending_payment',
      'awaiting_review',
      'partially_paid',
      'rejected',
    ].includes(b.status)
  const pendingSlip = b.slips.some((x) => x.status === 'pending')

  const history = [
    ...b.payments.map((p) => ({
      id: p.id,
      at: p.created_at,
      label:
        p.kind === 'refund'
          ? t('pay.h.refund')
          : p.kind === 'cash'
            ? t('pay.h.cash')
            : t('pay.h.slip'),
      amount: p.kind === 'refund' ? -p.amount : p.amount,
      note: null as string | null,
      tone: p.kind === 'refund' ? 'text-destructive' : 'text-emerald-600',
    })),
    ...b.slips.map((x) => ({
      id: x.id,
      at: x.created_at,
      label:
        x.status === 'pending'
          ? t('pay.h.slipPending')
          : t('pay.h.slipRejected'),
      amount: x.amount ?? null,
      note: x.reject_reason,
      tone: 'text-muted-foreground',
    })),
  ].sort((a, c) => c.at.localeCompare(a.at))

  return (
    <div className='grid gap-5'>
      <section className='grid gap-1'>
        <p className='text-sm text-muted-foreground'>{ev.name}</p>
        <h1 className='flex flex-wrap items-center gap-2 text-2xl font-extrabold'>
          <span className='font-mono'>{b.booking_no}</span>
          <StatusBadge status={b.status} label={t(`status.${b.status}`)} />
          {overdue && (
            <StatusBadge
              status='rejected'
              label={t('pay.overdue')}
              className='bg-destructive text-white'
            />
          )}
        </h1>
        <p className='text-sm'>
          {b.shop_name ? `${b.shop_name} · ` : ''}
          {b.customer_name} ·{' '}
          {t('plan.tables', {
            codes: b.tables.map((tb) => tb.code).join(', '),
          })}
        </p>
      </section>

      <section className='grid gap-2 rounded-2xl border p-5'>
        {b.discount_amount > 0 && (
          <>
            <Line label={t('pay.full')} value={money(b.subtotal_amount)} />
            <Line
              label={b.is_free ? t('pay.discountFree') : t('pay.discount')}
              value={`-${money(b.discount_amount)}`}
            />
          </>
        )}
        <Line label={t('pay.total')} value={money(s.total)} />
        <Line
          label={t('pay.paid')}
          value={money(s.paid)}
          className='text-emerald-700 dark:text-emerald-400'
        />
        <Line label={t('pay.left')} value={money(s.remaining)} big />
        {s.minPercent != null && (
          <Line
            label={t('pay.min', { p: s.minPercent })}
            value={
              s.shortOfMin > 0
                ? t('pay.minShort', {
                    min: money(s.minAmount),
                    short: money(s.shortOfMin),
                  })
                : `${money(s.minAmount)} ✓`
            }
          />
        )}
        {due && s.remaining > 0 && (
          <Line
            label={t('pc.due')}
            value={due}
            className={cn(overdue && 'font-semibold text-destructive')}
          />
        )}
        {s.overpaid > 0 && (
          <p className='flex items-center gap-2 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300'>
            <AlertTriangle className='size-4 shrink-0' />
            {t('pay.overpaid', { amount: money(s.overpaid) })}
          </p>
        )}
        {pendingSlip && (
          <p className='text-sm text-violet-700 dark:text-violet-400'>
            {t('pay.pendingSlip')}
          </p>
        )}
        {b.status === 'confirmed' && (
          <p className='text-sm font-medium text-emerald-700 dark:text-emerald-400'>
            {t('pay.confirmed')}
          </p>
        )}
      </section>

      {canPay && (
        <section className='grid gap-4 rounded-2xl border p-5'>
          <h2 className='font-semibold'>{t('pay.payMore')}</h2>
          <Bank ev={ev} />
          <SlipForm
            key={`${s.paid}-${b.slips.length}`}
            token={token}
            bookingNo={b.booking_no}
            summary={s}
            dueAt={ev.installment_due_at}
            onDone={() => qc.invalidateQueries({ queryKey: payPageKey(token) })}
          />
        </section>
      )}

      <section className='grid gap-2'>
        <h2 className='flex items-center gap-2 font-semibold'>
          <Receipt className='size-4' /> {t('pay.history')}
        </h2>
        {history.length === 0 ? (
          <p className='text-sm text-muted-foreground'>{t('pay.noHistory')}</p>
        ) : (
          <ul className='divide-y rounded-xl border'>
            {history.map((h) => (
              <li key={h.id} className='flex items-start gap-3 px-4 py-3'>
                <div className='min-w-0 flex-1'>
                  <div className='text-sm font-medium'>{h.label}</div>
                  <div className='text-xs text-muted-foreground'>
                    {date(h.at, 'history')}
                  </div>
                  {h.note && (
                    <div className='text-xs text-destructive'>{h.note}</div>
                  )}
                </div>
                {h.amount != null && (
                  <div className={cn('tabular-nums', h.tone)}>
                    {h.amount < 0 ? '-' : ''}
                    {num(Math.abs(h.amount))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <PayLinkBox token={token} />
    </div>
  )
}

function Line({
  label,
  value,
  big,
  className,
}: {
  label: string
  value: string
  big?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-3 text-sm',
        big && 'text-base font-bold',
        className
      )}
    >
      <span className={cn(!big && 'text-muted-foreground')}>{label}</span>
      <span className={cn('text-end tabular-nums', big && 'text-2xl')}>
        {value}
      </span>
    </div>
  )
}

function Bank({ ev }: { ev: PayPageData['event'] }) {
  const { t } = useI18n()
  const copy = (text: string) =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(t('bank.copiedAccount')))
      .catch(() => toast.error(t('copyFailed')))
  if (!ev.bank_account_no && !ev.bank_name)
    return (
      <p className='text-sm whitespace-pre-line'>
        {ev.bank_info || t('bank.none')}
      </p>
    )
  return (
    <div className='grid gap-1 rounded-xl bg-muted/40 p-4'>
      <div className='text-xs text-muted-foreground'>
        {t('bank.transferTo')}
      </div>
      <div className='flex flex-wrap items-center gap-2 font-semibold'>
        {ev.bank_name}
        {ev.bank_account_no && (
          <>
            <span className='font-mono text-lg tracking-wide'>
              {ev.bank_account_no}
            </span>
            <Button
              type='button'
              size='sm'
              variant='outline'
              className='h-7 rounded-full px-3 text-xs'
              onClick={() => copy(ev.bank_account_no!.replace(/\D/g, ''))}
            >
              <Copy className='size-3' /> {t('bank.copy')}
            </Button>
          </>
        )}
      </div>
      {ev.bank_account_name && (
        <div className='text-sm text-muted-foreground'>
          {t('bank.accountName', { name: ev.bank_account_name })}
        </div>
      )}
      {ev.bank_info && (
        <div className='text-sm whitespace-pre-line text-muted-foreground'>
          {ev.bank_info}
        </div>
      )}
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className='min-h-svh bg-background'>
      <BookingHeader />
      <main className='mx-auto grid max-w-xl gap-6 px-4 py-6'>{children}</main>
    </div>
  )
}
