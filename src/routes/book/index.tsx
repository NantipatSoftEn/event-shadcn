import { createFileRoute } from '@tanstack/react-router'
import { LocaleProvider } from '@/lib/i18n'
import { EventPicker } from '@/features/booking/event-picker'

export const Route = createFileRoute('/book/')({
  component: BookIndex,
})

function BookIndex() {
  return (
    <LocaleProvider>
      <EventPicker />
    </LocaleProvider>
  )
}
