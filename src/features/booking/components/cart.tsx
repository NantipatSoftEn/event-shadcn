import { ShoppingBag, X } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import type { BoothTable, Zone } from '@/features/events/data/types'
import { priceOf } from '../api'

type Props = {
  tables: BoothTable[]
  zones: Zone[]
  disabled?: boolean
  onRemove: (t: BoothTable) => void
  onClear: () => void
  onCheckout: () => void
}

export function Cart({
  tables,
  zones,
  disabled,
  onRemove,
  onClear,
  onCheckout,
}: Props) {
  const { t, money } = useI18n()
  const total = tables.reduce((s, tb) => s + priceOf(tb, zones), 0)
  return (
    <div className='flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm'>
      <div className='flex items-center justify-between'>
        <h3 className='flex items-center gap-2 font-semibold'>
          <ShoppingBag className='size-4' /> {t('cart.title')}
          {tables.length > 0 && (
            <span className='rounded-full bg-primary px-2 text-xs text-primary-foreground'>
              {tables.length}
            </span>
          )}
        </h3>
        {tables.length > 0 && (
          <button
            type='button'
            onClick={onClear}
            className='text-xs text-muted-foreground underline'
          >
            {t('cart.clear')}
          </button>
        )}
      </div>
      {tables.length === 0 ? (
        <p className='rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground'>
          {t('cart.empty')}
          <br />
          {t('cart.emptyMulti')}
        </p>
      ) : (
        <ul className='flex max-h-64 flex-col gap-1.5 overflow-y-auto'>
          {tables.map((tb) => {
            const z = zones.find((x) => x.id === tb.zone_id)
            return (
              <li
                key={tb.id}
                className='flex items-center gap-3 rounded-lg bg-muted/50 px-3 py-2'
              >
                <span
                  className='size-3 shrink-0 rounded-sm'
                  style={{ background: z?.color }}
                />
                <span className='font-semibold'>{tb.code}</span>
                <span className='truncate text-xs text-muted-foreground'>
                  {z?.name}
                </span>
                <span className='ms-auto text-sm tabular-nums'>
                  {money(priceOf(tb, zones))}
                </span>
                <button
                  type='button'
                  aria-label={t('cart.remove', { code: tb.code })}
                  onClick={() => onRemove(tb)}
                  className='rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                >
                  <X className='size-4' />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className='flex items-baseline justify-between border-t pt-3'>
        <span className='text-sm text-muted-foreground'>{t('cart.total')}</span>
        <span className='text-2xl font-bold tabular-nums'>{money(total)}</span>
      </div>
      <Button
        size='lg'
        className='h-12 text-base'
        disabled={!tables.length || disabled}
        onClick={onCheckout}
      >
        {tables.length ? t('book.bookN', { n: tables.length }) : t('cart.book')}
      </Button>
      <p className='text-center text-xs text-muted-foreground'>
        {t('cart.note')}
      </p>
    </div>
  )
}
