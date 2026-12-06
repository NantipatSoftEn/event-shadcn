import { createFileRoute } from '@tanstack/react-router'
import { EventPicker } from '@/features/booking/event-picker'

export const Route = createFileRoute('/map/')({
  component: () => <EventPicker mode='view' />,
})
