import { createFileRoute } from '@tanstack/react-router'
import { LocaleProvider } from '@/lib/i18n'
import { PayPage } from '@/features/pay'

export const Route = createFileRoute('/pay/$token')({
  component: PayTokenPage,
})

function PayTokenPage() {
  return (
    <LocaleProvider>
      <PayPage />
    </LocaleProvider>
  )
}
