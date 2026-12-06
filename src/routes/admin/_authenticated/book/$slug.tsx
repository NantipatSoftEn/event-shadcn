import { createFileRoute } from '@tanstack/react-router'
import { BookTables } from '@/features/booking'

// Back office: pick tables and book them for a customer.
export const Route = createFileRoute('/admin/_authenticated/book/$slug')({
  component: StaffBooking,
})

function StaffBooking() {
  const { slug } = Route.useParams()
  return <BookTables slug={slug} mode='staff' />
}
