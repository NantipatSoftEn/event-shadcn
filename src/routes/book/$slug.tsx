import { createFileRoute } from '@tanstack/react-router'
import { BookTables } from '@/features/booking'

// Public booking page: customers pick tables and book.
export const Route = createFileRoute('/book/$slug')({
  component: PublicBooking,
})

function PublicBooking() {
  const { slug } = Route.useParams()
  return <BookTables slug={slug} mode='book' />
}
