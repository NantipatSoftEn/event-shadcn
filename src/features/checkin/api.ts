// Check-in data: the event's confirmed bookings and their check-ins, kept live across devices.
import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import type { DayKey } from './days'
import type { Checkin, CheckinBooking } from './rows'

const BOOKING_COLS =
  'id,booking_no,shop_name,customer_name,phone,logo_path,checkin_token,booking_tables(table:tables(code))'

const checkinKeys = {
  bookings: (eventId: string) => ['checkin-bookings', eventId] as const,
  checkins: (eventId: string) => ['checkins', eventId] as const,
}

export function useCheckinBookings(eventId: string | null) {
  return useQuery({
    queryKey: checkinKeys.bookings(eventId ?? ''),
    enabled: !!eventId,
    staleTime: 30 * 1000,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('bookings')
          .select(BOOKING_COLS)
          .eq('event_id', eventId!)
          .eq('status', 'confirmed')
      ) as unknown as CheckinBooking[],
  })
}

export function useCheckins(eventId: string | null) {
  const qc = useQueryClient()
  // live: another phone's scan shows up here at once
  useEffect(() => {
    if (!eventId) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(
        () => qc.invalidateQueries({ queryKey: checkinKeys.checkins(eventId) }),
        300
      )
    }
    const ch = supabase
      .channel(`checkins-${eventId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'booking_checkins' },
        refresh
      )
      .subscribe()
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(ch)
    }
  }, [eventId, qc])

  return useQuery({
    queryKey: checkinKeys.checkins(eventId ?? ''),
    enabled: !!eventId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('booking_checkins')
          .select('*')
          .eq('event_id', eventId!)
      ) as Checkin[],
  })
}

/** The booking behind a scanned token (any status, so a wrong one can be explained). */
export async function bookingByToken(token: string) {
  return unwrap(
    await supabase
      .from('bookings')
      .select(`${BOOKING_COLS},event_id,status`)
      .eq('checkin_token', token)
      .maybeSingle()
  ) as unknown as (CheckinBooking & { event_id: string; status: string }) | null
}

const MESSAGES: Record<string, string> = {
  'booking not confirmed': 'การจองนี้ยังไม่ได้ยืนยัน เช็คอินไม่ได้',
  'booking not found': 'ไม่พบการจองนี้',
  'not allowed': 'เฉพาะแอดมินเท่านั้น',
}
const friendly = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e)
  return new Error(MESSAGES[m] ?? m)
}

export async function saveCheckin(a: {
  bookingId: string
  day: DayKey
  name: string
  phone: string
  sign: boolean
  method: 'scan' | 'manual'
}) {
  try {
    return unwrap(
      await supabase.rpc('checkin_save', {
        p_booking: a.bookingId,
        p_day: a.day,
        p_name: a.name,
        p_phone: a.phone,
        p_sign: a.sign,
        p_method: a.method,
      })
    ) as Checkin
  } catch (e) {
    throw friendly(e)
  }
}

export async function undoCheckin(bookingId: string, day: DayKey) {
  try {
    unwrap(
      await supabase.rpc('checkin_undo', { p_booking: bookingId, p_day: day })
    )
  } catch (e) {
    throw friendly(e)
  }
}

export async function clearTrial(eventId: string) {
  try {
    return unwrap(
      await supabase.rpc('checkin_clear_trial', { p_event: eventId })
    ) as number
  } catch (e) {
    throw friendly(e)
  }
}

export const useRefreshCheckins = () => {
  const qc = useQueryClient()
  return (eventId: string) =>
    qc.invalidateQueries({ queryKey: checkinKeys.checkins(eventId) })
}
