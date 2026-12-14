import { useQuery } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import { bkkStart } from '@/features/visitor-stats/range'
import { monthBounds } from './month'

export type CalendarBooking = {
  id: string
  booking_no: string
  shop_name: string | null
  customer_name: string
  created_at: string
  event_id: string
  event: { name: string } | null
}

/** Confirmed bookings made in the month (Thai time), placed on the day they were made. */
export function useCalendarBookings(month: string, eventId: string | null) {
  return useQuery({
    queryKey: ['calendar-bookings', month, eventId],
    queryFn: async () => {
      const { first, next } = monthBounds(month)
      let q = supabase
        .from('bookings')
        .select(
          'id,booking_no,shop_name,customer_name,created_at,event_id,event:events(name)'
        )
        .eq('status', 'confirmed')
        .gte('created_at', bkkStart(first))
        .lt('created_at', bkkStart(next))
        .order('created_at')
      if (eventId) q = q.eq('event_id', eventId)
      return unwrap(await q) as unknown as CalendarBooking[]
    },
    staleTime: 30 * 1000,
  })
}

/** Unique visitors and page views for each day of the month. */
export function useCalendarVisitors(month: string, eventId: string | null) {
  return useQuery({
    queryKey: ['calendar-visitors', month, eventId],
    queryFn: async () => {
      const { first, next } = monthBounds(month)
      const data = unwrap(
        await supabase.rpc('page_view_stats', {
          p_from: bkkStart(first),
          p_to: bkkStart(next),
          p_bucket: 'day',
          p_event: eventId,
        })
      ) as { series: { at: string; views: number; visitors: number }[] }
      return new Map(
        data.series.map((s) => [
          s.at.slice(0, 10),
          { views: s.views, visitors: s.visitors },
        ])
      )
    },
    staleTime: 30 * 1000,
  })
}
