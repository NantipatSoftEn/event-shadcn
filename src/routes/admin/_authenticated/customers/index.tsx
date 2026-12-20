import { createFileRoute } from '@tanstack/react-router'
import { Customers } from '@/features/customers'

export const Route = createFileRoute('/admin/_authenticated/customers/')({
  component: Customers,
})
