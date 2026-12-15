import { format } from 'date-fns'
import { ArrowLeftRight } from 'lucide-react'
import { baht } from '@/features/events/data/constants'
import { useBookingTableChanges } from './api'
import { countsText, sumChanges } from './changes'

const dt = (s: string) => format(new Date(s), 'd MMM yyyy HH:mm')

/** Booking sheet: every time an admin changed this booking's tables. */
export function TableChangeHistory({ bookingId }: { bookingId: string }) {
  const { data = [], isLoading, error } = useBookingTableChanges(bookingId)
  if (isLoading || (!error && data.length === 0)) return null
  const sum = sumChanges(data)
  return (
    <div className='grid gap-2'>
      <h3 className='flex items-center gap-1.5 font-semibold'>
        <ArrowLeftRight className='size-4' /> ประวัติเปลี่ยนโต๊ะ ({sum.times}{' '}
        ครั้ง)
      </h3>
      {error ? (
        <p className='text-sm text-destructive'>{error.message}</p>
      ) : (
        <>
          <p className='text-sm text-muted-foreground'>
            รวม <b className='text-foreground'>{countsText(sum)}</b> โต๊ะ
          </p>
          <ol className='divide-y rounded-md border text-sm'>
            {[...data].reverse().map((c) => (
              <li key={c.id} className='grid gap-0.5 px-3 py-2'>
                <div className='flex flex-wrap items-center justify-between gap-x-3'>
                  <span className='font-medium'>{countsText(c)} โต๊ะ</span>
                  <span className='text-xs text-muted-foreground'>
                    {dt(c.changed_at)}
                  </span>
                </div>
                <div>
                  {c.old_codes.join(', ') || '-'} →{' '}
                  <b>{c.new_codes.join(', ') || '-'}</b>
                </div>
                <div className='text-xs text-muted-foreground'>
                  {c.old_total != null && c.new_total != null && (
                    <>
                      ยอด {baht(c.old_total)} → {baht(c.new_total)}
                    </>
                  )}
                  {c.changed_by_email && <> · โดย {c.changed_by_email}</>}
                  {c.note && <> · {c.note}</>}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
