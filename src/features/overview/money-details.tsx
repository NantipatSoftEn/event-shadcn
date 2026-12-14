import { cn } from '@/lib/utils'
import { baht } from '@/features/events/data/constants'
import type { MoneyStats } from './money'

/** Income split and money in/out, for all events or one event's card. */
export function MoneyDetails({
  m,
  compact,
}: {
  m: MoneyStats
  compact?: boolean
}) {
  const income: Item[] = [
    { label: 'รายได้ค่าโต๊ะ', value: m.tableIncome },
    { label: 'รายได้ค่าไฟ', value: m.powerIncome },
  ]
  const cash: Item[] = [
    { label: 'รับแล้ว', value: m.received, tone: 'text-emerald-600' },
    { label: 'ค้างรับ', value: m.outstanding, tone: 'text-amber-600' },
    { label: 'คืนแล้ว', value: m.refunded },
    {
      label: 'จ่ายเกินรอคืน',
      value: m.refundDue,
      tone: m.refundDue > 0 ? 'text-destructive' : undefined,
    },
  ]

  if (compact)
    return (
      <div className='grid gap-1 rounded-md bg-muted/50 p-3 text-sm'>
        <Line items={income} />
        <Line items={cash} />
        <div className='text-xs text-muted-foreground'>
          ร้านยืนยันแล้ว {m.shopsConfirmed} · โต๊ะฟรี {m.free.tables} (
          {baht(m.free.value)}) · โต๊ะที่ให้เพิ่ม {m.discounted.tables} (ส่วนลด{' '}
          {baht(m.discounted.value)}) · สลิปแอดมิน {m.slipsAdmin} / อัตโนมัติ{' '}
          {m.slipsAuto} · การจองแอดมินยืนยัน {m.bookingsAdmin} / อัตโนมัติ{' '}
          {m.bookingsAuto}
        </div>
      </div>
    )

  return (
    <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-6'>
      {[...income, ...cash].map((x) => (
        <div key={x.label}>
          <div className='text-xs text-muted-foreground'>{x.label}</div>
          <div className={cn('text-lg font-semibold tabular-nums', x.tone)}>
            {baht(x.value)}
          </div>
        </div>
      ))}
    </div>
  )
}

type Item = { label: string; value: number; tone?: string }

function Line({ items }: { items: Item[] }) {
  return (
    <div className='flex flex-wrap gap-x-4 gap-y-1'>
      {items.map((x) => (
        <span key={x.label}>
          {x.label}{' '}
          <b className={cn('tabular-nums', x.tone)}>{baht(x.value)}</b>
        </span>
      ))}
    </div>
  )
}
