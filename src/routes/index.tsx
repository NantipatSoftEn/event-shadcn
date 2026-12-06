import { createFileRoute } from '@tanstack/react-router'
import { EventPicker } from '@/features/booking/event-picker'

// Public booking page (no login).
export const Route = createFileRoute('/')({
  component: EventPicker,
})
