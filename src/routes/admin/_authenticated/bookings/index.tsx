import z from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { Bookings } from '@/features/bookings'

const searchSchema = z.object({
  status: z
    .enum([
      'pending_payment',
      'awaiting_review',
      'partially_paid',
      'confirmed',
      'rejected',
      'cancelled',
      'expired',
      'all',
    ])
    .optional()
    .catch(undefined),
  event: z.string().optional().catch(undefined),
  /** booking id whose details open on arrival (links from overview / calendar) */
  open: z.string().optional().catch(undefined),
  /** extra filters on money: not paid yet, overdue, owes a refund, stranded */
  flag: z
    .enum(['unpaid', 'overdue', 'refund', 'stranded'])
    .optional()
    .catch(undefined),
})

export const Route = createFileRoute('/admin/_authenticated/bookings/')({
  validateSearch: searchSchema,
  component: Bookings,
})
