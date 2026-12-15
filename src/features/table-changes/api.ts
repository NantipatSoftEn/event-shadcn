import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { missingTable, type TableChange } from './changes'

export const TABLE_CHANGES_KEY = ['table-changes'] as const

const COLS =
  'id,booking_id,event_id,old_codes,new_codes,moved,added,removed,old_total,new_total,note,changed_by_email,changed_at'

/** Table changes, oldest first; no history yet (SQL not run) = []. */
export async function fetchTableChanges(
  f: {
    bookingId?: string
    eventId?: string | null
    /** ISO times: from inclusive, to exclusive */
    from?: string
    to?: string
  } = {}
): Promise<TableChange[]> {
  let q = supabase.from('booking_table_changes').select(COLS)
  if (f.bookingId) q = q.eq('booking_id', f.bookingId)
  if (f.eventId) q = q.eq('event_id', f.eventId)
  if (f.from) q = q.gte('changed_at', f.from)
  if (f.to) q = q.lt('changed_at', f.to)
  const { data, error } = await q.order('changed_at')
  if (error) {
    if (missingTable(error)) return []
    throw new Error(error.message)
  }
  return (data ?? []) as unknown as TableChange[]
}

/** Every table change of one booking, oldest first. */
export function useBookingTableChanges(bookingId: string | undefined) {
  return useQuery({
    queryKey: [...TABLE_CHANGES_KEY, 'booking', bookingId],
    enabled: !!bookingId,
    queryFn: () => fetchTableChanges({ bookingId }),
  })
}
