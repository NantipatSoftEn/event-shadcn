import { useQuery } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import { type Range, queryArgs } from './range'

export type StatsPoint = { at: string; views: number; visitors: number }
export type StatsPage = {
  page: 'home' | 'book' | 'pay'
  event_id: string | null
  event_name: string | null
  views: number
  visitors: number
}
export type VisitorStats = {
  views: number
  visitors: number
  bucket: 'hour' | 'day'
  series: StatsPoint[]
  by_page: StatsPage[]
}

export function useVisitorStats(range: Range, eventId: string | null) {
  const args = queryArgs(range)
  return useQuery({
    queryKey: ['visitor-stats', args, eventId],
    queryFn: async () => {
      const data = unwrap(
        await supabase.rpc('page_view_stats', { ...args, p_event: eventId })
      ) as Omit<VisitorStats, 'bucket'>
      return { ...data, bucket: args.p_bucket } as VisitorStats
    },
    // newest numbers when the admin comes back to the tab, nothing on a timer
    staleTime: 30 * 1000,
  })
}
