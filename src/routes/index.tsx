import { createFileRoute } from '@tanstack/react-router'
import { LocaleProvider } from '@/lib/i18n'
import { EventPicker } from '@/features/booking/event-picker'

// Public booking page (no login), in Thai / English / Traditional Chinese.
export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <LocaleProvider>
      <EventPicker />
    </LocaleProvider>
  )
}
