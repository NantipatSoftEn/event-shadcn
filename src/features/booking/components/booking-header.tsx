import { Link } from '@tanstack/react-router'
import { LayoutDashboard } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { AppVersion } from '@/components/app-version'
import { ThemeSwitch } from '@/components/theme-switch'
import { CustomerAccount } from './customer-account'
import { LocaleSwitch } from './locale-switch'

/** Customer Google sign-in button is hidden for now; set to true to bring it back. */
const SHOW_CUSTOMER_LOGIN = false

/** Header of the public booking pages, with a link to the back office for everyone. */
export function BookingHeader() {
  const { t } = useI18n()
  return (
    <header className='sticky top-0 z-30 border-b bg-background/80 backdrop-blur'>
      <div className='mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4'>
        <div className='flex items-center gap-3'>
          <Link to='/' className='text-lg font-extrabold tracking-tight'>
            MAYU<span className='text-primary/60'>CARD</span>
          </Link>
          <Button asChild variant='outline' size='sm'>
            <Link to='/admin' aria-label={t('header.backOfficeAria')}>
              <LayoutDashboard />
              <span className='max-[380px]:sr-only'>
                {t('header.backOffice')}
              </span>
            </Link>
          </Button>
        </div>
        <div className='flex items-center gap-2'>
          <AppVersion className='max-sm:hidden' />
          <LocaleSwitch />
          <ThemeSwitch />
          {SHOW_CUSTOMER_LOGIN && <CustomerAccount />}
        </div>
      </div>
    </header>
  )
}
