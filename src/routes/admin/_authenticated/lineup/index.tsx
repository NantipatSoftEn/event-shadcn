import { createFileRoute } from '@tanstack/react-router'
import { ShopLineup } from '@/features/shop-lineup'

export const Route = createFileRoute('/admin/_authenticated/lineup/')({
  component: ShopLineup,
})
