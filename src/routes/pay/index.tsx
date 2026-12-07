import { createFileRoute } from '@tanstack/react-router'
import { LocaleProvider } from '@/lib/i18n'
import { PayLookup } from '@/features/pay'

export const Route = createFileRoute('/pay/')({
  component: PayIndex,
})

function PayIndex() {
  return (
    <LocaleProvider>
      <PayLookup />
    </LocaleProvider>
  )
}
