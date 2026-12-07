import { createFileRoute } from '@tanstack/react-router'
import { LocaleProvider } from '@/lib/i18n'
import { BookTables } from '@/features/booking'

// Public booking page: customers pick tables and book.
export const Route = createFileRoute('/book/$slug')({
  component: PublicBooking,
})

function PublicBooking() {
  const { slug } = Route.useParams()
  return (
    <LocaleProvider>
      <BookTables slug={slug} mode='book' />
    </LocaleProvider>
  )
}
