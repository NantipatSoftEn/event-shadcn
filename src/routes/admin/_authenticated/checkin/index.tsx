import z from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { ShopCheckin } from '@/features/checkin'

// t = a shop's check-in token, from its QR scanned with a phone camera
const searchSchema = z.object({
  t: z.string().max(200).optional().catch(undefined),
})

export const Route = createFileRoute('/admin/_authenticated/checkin/')({
  validateSearch: searchSchema,
  component: ShopCheckin,
})
