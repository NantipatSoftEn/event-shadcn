import { createFileRoute } from '@tanstack/react-router'
import { VisitorStats } from '@/features/visitor-stats'

export const Route = createFileRoute('/admin/_authenticated/visitors/')({
  component: VisitorStats,
})
