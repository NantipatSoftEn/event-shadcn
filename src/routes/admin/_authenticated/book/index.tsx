import { createFileRoute } from '@tanstack/react-router'
import { EventPicker } from '@/features/booking/event-picker'

// Back office: staff book tables for customers.
export const Route = createFileRoute('/admin/_authenticated/book/')({
  component: () => <EventPicker mode='staff' />,
})
