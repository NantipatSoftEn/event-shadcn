import { Link, useRouterState } from '@tanstack/react-router'
import { LayoutDashboard, Store, Ticket } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { AppVersion } from '@/components/app-version'
import { ThemeSwitch } from '@/components/theme-switch'
import { CustomerAccount } from './customer-account'

/** Customer Google sign-in button is hidden for now; set to true to bring it back. */
const SHOW_CUSTOMER_LOGIN = false

/** Header of the public booking pages, with a link to the back office for everyone. */
export function BookingHeader() {
  return (
    <header className='sticky top-0 z-30 border-b bg-background/80 backdrop-blur'>
      <div className='mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2'>
        <div className='flex items-center gap-3'>
          <Link to='/' className='text-lg font-extrabold tracking-tight'>
            MAYU<span className='text-primary/60'>CARD</span>
          </Link>
          <Button asChild variant='outline' size='sm'>
            <Link to='/admin' aria-label='ไปหน้าหลังบ้าน'>
              <LayoutDashboard />
              หลังบ้าน
            </Link>
          </Button>
        </div>
        <PageSwitch />
        <div className='flex items-center gap-2'>
          <AppVersion className='max-sm:hidden' />
          <ThemeSwitch />
          {SHOW_CUSTOMER_LOGIN && <CustomerAccount />}
        </div>
      </div>
    </header>
  )
}

/** Switch between the booking page and the shop map, keeping the same event. */
function PageSwitch() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const onMap = path.startsWith('/map')
  // /book/<slug> or /map/<slug>: stay on the same event when switching
  const slug = path.match(/^\/(?:book|map)\/([^/]+)/)?.[1]
  const cls = (active: boolean) =>
    cn(
      'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition',
      active
        ? 'bg-background text-foreground shadow-sm'
        : 'text-muted-foreground hover:text-foreground'
    )
  return (
    <nav
      aria-label='เมนูหน้าเว็บ'
      className='flex items-center gap-1 rounded-lg bg-muted p-1 max-sm:order-last max-sm:w-full max-sm:[&>a]:flex-1 max-sm:[&>a]:justify-center'
    >
      {slug ? (
        <Link to='/book/$slug' params={{ slug }} className={cls(!onMap)}>
          <Ticket className='size-4' /> จองโต๊ะ
        </Link>
      ) : (
        <Link to='/book' className={cls(!onMap)}>
          <Ticket className='size-4' /> จองโต๊ะ
        </Link>
      )}
      {slug ? (
        <Link to='/map/$slug' params={{ slug }} className={cls(onMap)}>
          <Store className='size-4' /> ผังร้านค้า
        </Link>
      ) : (
        <Link to='/map' className={cls(onMap)}>
          <Store className='size-4' /> ผังร้านค้า
        </Link>
      )}
    </nav>
  )
}
