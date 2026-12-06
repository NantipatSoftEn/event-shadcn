import { createFileRoute } from '@tanstack/react-router'
import { BookTables } from '@/features/booking'

// Public seat map: customers look at the plan and tap shops (booking is done in the back office).
export const Route = createFileRoute('/book/$slug')({
  component: PublicPlan,
})

function PublicPlan() {
  const { slug } = Route.useParams()
  return <BookTables slug={slug} />
}
