import { useQuery } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import {
  fetchTableChanges,
  TABLE_CHANGES_KEY,
} from '@/features/table-changes/api'
import type { TableChange } from '@/features/table-changes/changes'
import { bkkStart } from '@/features/visitor-stats/range'
import { monthBounds } from './month'

export type CalendarBooking = {
  id: string
  booking_no: string
  shop_name: string | null
  customer_name: string
  logo_path: string | null
  created_at: string
  event_id: string
  event: { name: string } | null
  /** tables it holds now */
  booking_tables: { count: number }[]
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
          'id,booking_no,shop_name,customer_name,logo_path,created_at,event_id,event:events(name),booking_tables(count)'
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

export type CalendarChange = TableChange & {
  booking: {
    id: string
    booking_no: string
    shop_name: string | null
    customer_name: string
    logo_path: string | null
    status: string
    event: { name: string } | null
    booking_tables: { count: number }[]
  } | null
}

/**
 * Table changes made in the month (Thai time), placed on the day they were
 * made; changes of cancelled bookings left out.
 */
export function useCalendarChanges(month: string, eventId: string | null) {
  return useQuery({
    queryKey: [...TABLE_CHANGES_KEY, 'calendar', month, eventId],
    queryFn: async () => {
      const { first, next } = monthBounds(month)
      const changes = await fetchTableChanges({
        eventId,
        from: bkkStart(first),
        to: bkkStart(next),
      })
      const ids = [...new Set(changes.map((c) => c.booking_id))]
      if (!ids.length) return [] as CalendarChange[]
      const bookings = unwrap(
        await supabase
          .from('bookings')
          .select(
            'id,booking_no,shop_name,customer_name,logo_path,status,event:events(name),booking_tables(count)'
          )
          .in('id', ids)
      ) as unknown as NonNullable<CalendarChange['booking']>[]
      const byId = new Map(bookings.map((b) => [b.id, b]))
      return changes
        .map((c) => ({ ...c, booking: byId.get(c.booking_id) ?? null }))
        .filter(
          (c) =>
            c.booking &&
            c.booking.status !== 'cancelled' &&
            c.booking.status !== 'expired'
        )
    },
    staleTime: 30 * 1000,
  })
}
