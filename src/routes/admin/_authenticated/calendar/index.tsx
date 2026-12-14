import { createFileRoute } from '@tanstack/react-router'
import { BookingCalendar } from '@/features/booking-calendar'

export const Route = createFileRoute('/admin/_authenticated/calendar/')({
  component: BookingCalendar,
})
