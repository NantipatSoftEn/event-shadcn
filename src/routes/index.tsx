import { createFileRoute } from '@tanstack/react-router'
import { EventPicker } from '@/features/booking/event-picker'

// Public seat map (no login).
export const Route = createFileRoute('/')({
  component: EventPicker,
})
