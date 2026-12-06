import { createFileRoute } from '@tanstack/react-router'
import { SystemFlow } from '@/features/system-flow'

export const Route = createFileRoute('/admin/_authenticated/flow/')({
  component: SystemFlow,
})
