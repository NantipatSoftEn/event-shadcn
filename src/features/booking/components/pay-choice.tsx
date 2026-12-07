import { CalendarClock } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  dueText,
  type PayChoice,
  type PaymentSummary,
  plannedAmount,
} from '../payment'

/**
 * "ชำระเต็มจำนวน / ชำระไม่เต็มจำนวน" for events with installments: the minimum, what is left and the
 * due date are always on screen. Events without installments show nothing (pay in full).
 */
export function PayChoiceBox({
  id,
  summary: s,
  dueAt,
  choice,
  onChoice,
  typed,
  onTyped,
  showError,
}: {
  id: string
  summary: PaymentSummary
  dueAt: string | null
  choice: PayChoice
  onChoice: (c: PayChoice) => void
  typed: string
  onTyped: (v: string) => void
  showError?: boolean
}) {
  const { t, money, locale } = useI18n()
  if (s.minPercent == null) return null
  const plan = plannedAmount(choice, typed, s, t, locale)
  const due = dueText(dueAt, locale)
  return (
    <div className='grid gap-3 rounded-xl border p-4'>
      <RadioGroup
        value={choice}
        onValueChange={(v) => onChoice(v as PayChoice)}
        className='grid gap-2'
      >
        <label
          htmlFor={`${id}-full`}
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5',
            choice === 'full' && 'border-primary bg-primary/5'
          )}
        >
          <RadioGroupItem id={`${id}-full`} value='full' />
          <span className='flex-1 font-medium'>{t('pc.full')}</span>
          <span className='tabular-nums'>{money(s.remaining)}</span>
        </label>
        <label
          htmlFor={`${id}-partial`}
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5',
            choice === 'partial' && 'border-primary bg-primary/5'
          )}
        >
          <RadioGroupItem id={`${id}-partial`} value='partial' />
          <span className='flex-1 font-medium'>{t('pc.partial')}</span>
        </label>
      </RadioGroup>

      {choice === 'partial' && (
        <div className='grid gap-1.5'>
          <Label htmlFor={`${id}-amt`}>{t('pc.amount')}</Label>
          <Input
            id={`${id}-amt`}
            type='number'
            inputMode='decimal'
            min={1}
            max={s.remaining}
            value={typed}
            onChange={(e) => onTyped(e.target.value)}
            aria-invalid={!!(showError && plan.error)}
          />
          {showError && plan.error && (
            <p className='text-xs text-destructive'>{plan.error}</p>
          )}
          {!plan.error && plan.belowMin && (
            <p className='text-xs text-amber-700 dark:text-amber-400'>
              {t('pc.belowMin', { min: money(s.minAmount) })}
            </p>
          )}
        </div>
      )}

      <dl className='grid gap-1 rounded-lg bg-muted/50 p-3 text-sm'>
        <div className='flex justify-between font-semibold'>
          <dt>{t('pc.min', { p: s.minPercent })}</dt>
          <dd className='tabular-nums'>{money(s.minAmount)}</dd>
        </div>
        {s.paid > 0 && (
          <div className='flex justify-between text-muted-foreground'>
            <dt>{t('pc.paid')}</dt>
            <dd className='tabular-nums'>{money(s.paid)}</dd>
          </div>
        )}
        <div className='flex justify-between text-muted-foreground'>
          <dt>
            {choice === 'partial' && !plan.error && plan.amount > 0
              ? t('pc.leftAfter')
              : t('pc.left')}
          </dt>
          <dd className='tabular-nums'>
            {money(
              choice === 'partial' && !plan.error && plan.amount > 0
                ? Math.max(0, s.remaining - plan.amount)
                : s.remaining
            )}
          </dd>
        </div>
        {due && (
          <div className='flex items-center justify-between gap-2 pt-1 font-medium text-amber-700 dark:text-amber-400'>
            <dt className='flex items-center gap-1.5'>
              <CalendarClock className='size-4' /> {t('pc.due')}
            </dt>
            <dd>{due}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}
