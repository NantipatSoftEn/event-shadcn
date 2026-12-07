import { Check, Languages } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { LOCALE_NAME, LOCALE_SHORT, LOCALES } from '@/lib/i18n/locales'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** TH / EN / 繁中 switch in the header of the customer pages. */
export function LocaleSwitch() {
  const { locale, setLocale, t } = useI18n()
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant='outline'
          size='sm'
          className='gap-1.5 rounded-full px-3'
          aria-label={`${t('header.language')}: ${LOCALE_NAME[locale]}`}
        >
          <Languages className='size-4' />
          <span className='font-semibold'>{LOCALE_SHORT[locale]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-40'>
        <DropdownMenuLabel className='text-xs font-normal text-muted-foreground'>
          {t('header.language')}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LOCALES.map((l) => (
          <DropdownMenuItem
            key={l}
            lang={l}
            onClick={() => setLocale(l)}
            className='gap-2'
          >
            <span className='w-8 text-xs text-muted-foreground'>
              {LOCALE_SHORT[l]}
            </span>
            {LOCALE_NAME[l]}
            <Check
              size={14}
              className={cn('ms-auto', locale !== l && 'invisible')}
            />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
