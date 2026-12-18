import { createFileRoute } from '@tanstack/react-router'
import { Surveys } from '@/features/surveys'

export const Route = createFileRoute('/admin/_authenticated/surveys/')({
  component: Surveys,
})
