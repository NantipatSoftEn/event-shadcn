import { createFileRoute } from '@tanstack/react-router'
import { BookTables } from '@/features/booking'

// Public shop map: look at the plan and tap a shop's logo, no booking here.
export const Route = createFileRoute('/map/$slug')({
  component: ShopMap,
})

function ShopMap() {
  const { slug } = Route.useParams()
  return <BookTables slug={slug} mode='view' />
}
