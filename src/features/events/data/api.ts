import { useEffect, useState } from 'react'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import type { Locale } from '@/lib/i18n/locales'
import { LOGO_MAX_PX, LONG_CACHE, shrinkImage } from '@/lib/shrink-image'
import { signedUrls } from '@/lib/signed-urls'
import { supabase, unwrap } from '@/lib/supabase'
import {
  type CaseBooking,
  type CaseRow,
  confirmCases,
} from '@/features/overview/cases'
import {
  type LedgerRow,
  type MoneyStats,
  type SlipRow,
  moneyStats,
} from '@/features/overview/money'
import {
  fetchTableChanges,
  TABLE_CHANGES_KEY,
} from '@/features/table-changes/api'
import type { TableChange } from '@/features/table-changes/changes'
import type {
  BookingStatus,
  BookingWithDetails,
  BoothTable,
  LayoutShape,
  McEvent,
  Zone,
} from './types'

export const qk = {
  events: ['events'] as const,
  event: (id: string) => ['events', id] as const,
  zones: (eventId: string) => ['zones', eventId] as const,
  tables: (eventId: string) => ['tables', eventId] as const,
  shapes: (eventId: string) => ['shapes', eventId] as const,
  bookings: ['bookings'] as const,
  stats: ['stats'] as const,
}

// ------------------------------------------------------------------ events

export type EventInput = Partial<Omit<McEvent, 'id' | 'created_at'>> & {
  id?: string
  name: string
  slug: string
}

export function useEvents() {
  return useQuery({
    queryKey: qk.events,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('events')
          .select('*')
          .order('created_at', { ascending: false })
      ) as McEvent[],
  })
}

export function useEvent(id: string) {
  return useQuery({
    queryKey: qk.event(id),
    queryFn: async () =>
      unwrap(
        await supabase.from('events').select('*').eq('id', id).single()
      ) as McEvent,
  })
}

export function useSaveEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: EventInput) => {
      const q = id
        ? supabase.from('events').update(input).eq('id', id)
        : supabase.from('events').insert(input)
      return unwrap(await q.select().single()) as McEvent
    },
    onSuccess: (ev) => {
      qc.invalidateQueries({ queryKey: qk.events })
      qc.setQueryData(qk.event(ev.id), ev)
    },
  })
}

export function useDeleteEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.from('events').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.events }),
  })
}

export function useCopyLayout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (args: { from: string; to: string }) =>
      unwrap(
        await supabase.rpc('copy_layout', {
          p_from_event: args.from,
          p_to_event: args.to,
        })
      ) as number,
    onSuccess: (_n, { to }) => invalidateLayout(qc, to),
  })
}

export async function uploadFloorplan(eventId: string, file: File) {
  const ext = file.name.split('.').pop() ?? 'png'
  const path = `${eventId}/${Date.now()}.${ext}`
  const { error } = await supabase.storage
    .from('floorplans')
    .upload(path, file, {
      upsert: true,
      contentType: file.type,
      cacheControl: LONG_CACHE,
    })
  if (error) throw new Error(error.message)
  return supabase.storage.from('floorplans').getPublicUrl(path).data.publicUrl
}

/** Most venue photos an event can have (also checked in the database). */
export const MAX_VENUE_PHOTOS = 5
/** Largest image the back office accepts for the logo or a venue photo. */
export const MAX_EVENT_IMAGE_MB = 5

/** Upload the event logo or a venue photo to the public event-media bucket. */
export async function uploadEventImage(
  eventId: string | undefined,
  kind: 'logo' | 'venue',
  file: File
) {
  if (!file.type.startsWith('image/')) throw new Error('ไฟล์ต้องเป็นรูปภาพ')
  if (file.size > MAX_EVENT_IMAGE_MB * 1024 * 1024)
    throw new Error(`รูปต้องไม่เกิน ${MAX_EVENT_IMAGE_MB} MB`)
  // customers download these on every visit: keep them light
  file = await shrinkImage(file, { max: kind === 'logo' ? 800 : 1600 })
  const ext = (file.name.split('.').pop() ?? 'png').toLowerCase()
  const folder = eventId ?? 'new'
  const path = `${folder}/${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage
    .from('event-media')
    .upload(path, file, { contentType: file.type, cacheControl: LONG_CACHE })
  if (error) throw new Error(error.message)
  return supabase.storage.from('event-media').getPublicUrl(path).data.publicUrl
}

// ------------------------------------------------------------------ zones

export function useZones(eventId: string) {
  return useQuery({
    queryKey: qk.zones(eventId),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('zones')
          .select('*')
          .eq('event_id', eventId)
          .order('sort_order')
          .order('name')
      ) as Zone[],
  })
}

export function useSaveZone(eventId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<Zone> & { name: string }) => {
      const q = id
        ? supabase.from('zones').update(input).eq('id', id)
        : supabase.from('zones').insert({ ...input, event_id: eventId })
      return unwrap(await q.select().single()) as Zone
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.zones(eventId) }),
  })
}

export function useDeleteZone(eventId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.from('zones').delete().eq('id', id)),
    onSuccess: () => invalidateLayout(qc, eventId),
  })
}

// ------------------------------------------------------------------ tables

/** The columns of BoothTable (leaves out timestamps). */
const TABLE_COLS =
  'id,event_id,zone_id,code,price_override,x,y,w,h,rotation,status,held_until,note'

export function useTables(eventId: string) {
  return useQuery({
    queryKey: qk.tables(eventId),
    // realtime patches this list in place (see useTablesRealtime), so no refetch on focus
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('tables')
          .select(TABLE_COLS)
          .eq('event_id', eventId)
          .order('code')
      ) as BoothTable[],
  })
}

export type TableInput = Partial<BoothTable> & { code: string }

/** Insert new rows (no id) and update existing rows (with id) in one go. */
export function useSaveTables(eventId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (rows: TableInput[]) => {
      const withId = rows.filter((r) => r.id)
      const fresh = rows
        .filter((r) => !r.id)
        .map(({ id: _id, ...r }) => ({ ...r, event_id: eventId }))
      if (withId.length)
        unwrap(
          await supabase
            .from('tables')
            .upsert(withId.map((r) => ({ ...r, event_id: eventId })))
        )
      if (fresh.length) unwrap(await supabase.from('tables').insert(fresh))
      return rows.length
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tables(eventId) }),
  })
}

export function useDeleteTables(eventId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) =>
      unwrap(await supabase.from('tables').delete().in('id', ids)),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tables(eventId) }),
  })
}

// ------------------------------------------------------------------ shapes

export function useShapes(eventId: string) {
  return useQuery({
    queryKey: qk.shapes(eventId),
    queryFn: async () =>
      unwrap(
        await supabase
          .from('layout_shapes')
          .select('*')
          .eq('event_id', eventId)
          .order('created_at')
      ) as LayoutShape[],
  })
}

/** Replace the shapes of an event with the given list. */
export async function saveShapes(eventId: string, shapes: LayoutShape[]) {
  const keep = shapes.filter((s) => !s.id.startsWith('new-')).map((s) => s.id)
  let del = supabase.from('layout_shapes').delete().eq('event_id', eventId)
  if (keep.length) del = del.not('id', 'in', `(${keep.join(',')})`)
  unwrap(await del)
  const rows = shapes.map(({ id, ...s }) => ({
    ...s,
    ...(id.startsWith('new-') ? {} : { id }),
    event_id: eventId,
  }))
  const existing = rows.filter((r) => 'id' in r)
  const fresh = rows.filter((r) => !('id' in r))
  if (existing.length)
    unwrap(await supabase.from('layout_shapes').upsert(existing))
  if (fresh.length) unwrap(await supabase.from('layout_shapes').insert(fresh))
}

function invalidateLayout(qc: QueryClient, eventId: string) {
  qc.invalidateQueries({ queryKey: qk.zones(eventId) })
  qc.invalidateQueries({ queryKey: qk.tables(eventId) })
  qc.invalidateQueries({ queryKey: qk.shapes(eventId) })
  qc.invalidateQueries({ queryKey: qk.event(eventId) })
}

const byCode = (a: BoothTable, b: BoothTable) =>
  a.code < b.code ? -1 : a.code > b.code ? 1 : 0

/** Apply one realtime change to the cached table list (no refetch). */
export function patchTables(
  list: BoothTable[] | undefined,
  change: {
    eventType: 'INSERT' | 'UPDATE' | 'DELETE'
    new: Partial<BoothTable>
    old: Partial<BoothTable>
  }
): BoothTable[] | undefined {
  if (!list) return list
  if (change.eventType === 'DELETE') {
    const id = change.old.id
    return id ? list.filter((t) => t.id !== id) : list
  }
  const row = change.new as BoothTable
  if (!row?.id) return list
  const i = list.findIndex((t) => t.id === row.id)
  if (i === -1) return [...list, row].sort(byCode)
  const next = [...list]
  next[i] = { ...next[i], ...row }
  return next[i].code === list[i].code ? next : next.sort(byCode)
}

/**
 * Keep the table statuses of an event live while a page is open.
 * Each change is applied from the realtime message itself, so nobody downloads
 * the whole plan again; a full reload only happens after the channel reconnects.
 * Returns whether the live channel is connected right now.
 */
export function useTablesRealtime(eventId: string) {
  const qc = useQueryClient()
  const [connected, setConnected] = useState(false)
  useEffect(() => {
    let joined = false
    const ch = supabase
      .channel(`tables-${eventId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tables',
          filter: `event_id=eq.${eventId}`,
        },
        (payload) =>
          qc.setQueryData<BoothTable[]>(qk.tables(eventId), (list) =>
            patchTables(list, {
              eventType: payload.eventType,
              new: payload.new as Partial<BoothTable>,
              old: payload.old as Partial<BoothTable>,
            })
          )
      )
      .subscribe((status) => {
        const ok = status === 'SUBSCRIBED'
        setConnected(ok)
        // catch up on anything missed while the channel was down
        if (ok && joined) qc.invalidateQueries({ queryKey: qk.tables(eventId) })
        if (ok) joined = true
      })
    return () => {
      setConnected(false)
      supabase.removeChannel(ch)
    }
  }, [eventId, qc])
  return { connected }
}

// ------------------------------------------------------------------ bookings

const bookingSelect =
  '*, event:events(id,name,installment_min_percent,installment_due_at), booking_tables(price, table:tables(id,code,zone:zones(name,color))), payment_slips(*), booking_payments(*)'

export function useBookings(filter: {
  eventId?: string
  status?: BookingStatus | 'all'
}) {
  return useQuery({
    queryKey: [...qk.bookings, filter],
    queryFn: async () => {
      let q = supabase
        .from('bookings')
        .select(bookingSelect)
        .order('created_at', { ascending: false })
        .limit(500)
      if (filter.eventId) q = q.eq('event_id', filter.eventId)
      if (filter.status && filter.status !== 'all')
        q = q.eq('status', filter.status)
      const rows = unwrap(await q) as BookingWithDetails[]
      for (const b of rows) {
        b.payment_slips.sort((a, c) => c.created_at.localeCompare(a.created_at))
        b.booking_payments.sort((a, c) =>
          a.created_at.localeCompare(c.created_at)
        )
      }
      return rows
    },
  })
}

export function useBookingsRealtime() {
  const qc = useQueryClient()
  useEffect(() => {
    // one booking change touches several tables at once: reload once for the burst
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        qc.invalidateQueries({ queryKey: qk.bookings })
        qc.invalidateQueries({ queryKey: qk.stats })
      }, 800)
    }
    const ch = supabase
      .channel('bookings-admin')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        refresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payment_slips' },
        refresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'booking_payments' },
        refresh
      )
      .subscribe()
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(ch)
    }
  }, [qc])
}

export async function slipUrl(
  path: string,
  bucket: 'slips' | 'logos' = 'slips'
) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60 * 10)
  if (error) throw new Error(error.message)
  return data.signedUrl
}

function useBookingMutation<A>(fn: (args: A) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings })
      qc.invalidateQueries({ queryKey: qk.stats })
      qc.invalidateQueries({ queryKey: ['tables'] })
      qc.invalidateQueries({ queryKey: TABLE_CHANGES_KEY })
    },
  })
}

export const useApproveSlip = () =>
  useBookingMutation(async (a: { slipId: string; note?: string }) =>
    unwrap(
      await supabase.rpc('approve_slip', {
        p_slip_id: a.slipId,
        p_admin_note: a.note ?? null,
      })
    )
  )

export const useRejectSlip = () =>
  useBookingMutation(
    async (a: { slipId: string; reason: string; release: boolean }) =>
      unwrap(
        await supabase.rpc('reject_slip', {
          p_slip_id: a.slipId,
          p_reason: a.reason,
          p_release: a.release,
        })
      )
  )

export const useCancelBooking = () =>
  useBookingMutation(async (a: { bookingId: string; reason?: string }) =>
    unwrap(
      await supabase.rpc('cancel_booking', {
        p_booking_id: a.bookingId,
        p_reason: a.reason ?? null,
      })
    )
  )

/** Admin edits the customer's email on a booking (null clears it). */
export const useUpdateBookingEmail = () =>
  useBookingMutation(async (a: { bookingId: string; email: string | null }) => {
    const rows = unwrap(
      await supabase
        .from('bookings')
        .update({ email: a.email })
        .eq('id', a.bookingId)
        .select('id')
    ) as { id: string }[]
    if (!rows.length) throw new Error('ไม่มีสิทธิ์แก้ไขการจองนี้')
  })

/** Admin changes the language of the customer's emails (th / en / zh-Hant). */
export const useUpdateBookingLocale = () =>
  useBookingMutation(async (a: { bookingId: string; locale: Locale }) => {
    const rows = unwrap(
      await supabase
        .from('bookings')
        .update({ locale: a.locale })
        .eq('id', a.bookingId)
        .select('id')
    ) as { id: string }[]
    if (!rows.length) throw new Error('ไม่มีสิทธิ์แก้ไขการจองนี้')
  })

/** Back office: give a booking a shop logo (or change / remove it) when the customer forgot one. */
export function useUpdateBookingLogo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (a: {
      bookingId: string
      eventId: string
      file: File | null
    }) => {
      let path: string | null = null
      if (a.file) {
        const file = await shrinkImage(a.file, { max: LOGO_MAX_PX })
        const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
        path = `${a.eventId}/${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage
          .from('logos')
          .upload(path, file, {
            contentType: file.type,
            cacheControl: LONG_CACHE,
          })
        if (error) throw new Error(error.message)
      }
      const rows = unwrap(
        await supabase
          .from('bookings')
          .update({ logo_path: path })
          .eq('id', a.bookingId)
          .select('id')
      ) as { id: string }[]
      if (!rows.length) throw new Error('ไม่มีสิทธิ์แก้ไขการจองนี้')
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bookings })
      qc.invalidateQueries({ queryKey: ['booked-logos'] })
    },
  })
}

export const useChangeBookingTables = () =>
  useBookingMutation(
    async (a: { bookingId: string; tableIds: string[]; note?: string }) =>
      (
        unwrap(
          await supabase.rpc('change_booking_tables', {
            p_booking_id: a.bookingId,
            p_table_ids: a.tableIds,
            p_note: a.note ?? null,
          })
        ) as { old_total: number; new_total: number }[]
      )[0]
  )

// ------------------------------------------------------------------ payments (ledger)

/** Cash / other received, or a refund given back. Both need a note; a refund may carry a slip. */
export const useAddPayment = () =>
  useBookingMutation(
    async (a: {
      bookingId: string
      kind: 'cash' | 'refund'
      amount: number
      note: string
      image?: File | null
    }) => {
      let path: string | null = null
      if (a.image) {
        path = `refunds/${a.bookingId}/${crypto.randomUUID()}.${a.image.name.split('.').pop()?.toLowerCase() || 'jpg'}`
        const up = await supabase.storage
          .from('slips')
          .upload(path, a.image, { contentType: a.image.type })
        if (up.error) throw new Error(up.error.message)
      }
      return unwrap(
        await supabase.rpc('admin_add_payment', {
          p_booking_id: a.bookingId,
          p_kind: a.kind,
          p_amount: a.amount,
          p_note: a.note,
          p_image_path: path,
        })
      )
    }
  )

/** Admin uploads a slip; the caller then asks verify-slip to check it (see admin-payments). */
export async function adminAddSlip(a: {
  bookingId: string
  bookingNo: string
  file: File
  amount: number
}) {
  const path = `${a.bookingNo}/admin-${crypto.randomUUID()}.${a.file.name.split('.').pop()?.toLowerCase() || 'jpg'}`
  const up = await supabase.storage
    .from('slips')
    .upload(path, a.file, { contentType: a.file.type })
  if (up.error) throw new Error(up.error.message)
  return unwrap(
    await supabase.rpc('admin_add_slip', {
      p_booking_id: a.bookingId,
      p_image_path: path,
      p_amount: a.amount,
    })
  ) as string
}

export const useCountSlip = () =>
  useBookingMutation(
    async (a: { slipId: string; amount: number; note?: string }) =>
      unwrap(
        await supabase.rpc('admin_count_slip', {
          p_slip_id: a.slipId,
          p_amount: a.amount,
          p_note: a.note ?? null,
        })
      )
  )

export const useDiscardSlip = () =>
  useBookingMutation(async (a: { slipId: string; reason?: string }) =>
    unwrap(
      await supabase.rpc('admin_discard_slip', {
        p_slip_id: a.slipId,
        p_reason: a.reason ?? null,
      })
    )
  )

export const useVoidPayment = () =>
  useBookingMutation(async (a: { paymentId: string; note: string }) =>
    unwrap(
      await supabase.rpc('admin_void_payment', {
        p_payment_id: a.paymentId,
        p_note: a.note,
      })
    )
  )

export const useConfirmBooking = () =>
  useBookingMutation(async (a: { bookingId: string; note?: string }) =>
    unwrap(
      await supabase.rpc('admin_confirm_booking', {
        p_booking_id: a.bookingId,
        p_note: a.note ?? null,
      })
    )
  )

export const useResumeBooking = () =>
  useBookingMutation(async (a: { bookingId: string; note?: string }) =>
    unwrap(
      await supabase.rpc('admin_resume_booking', {
        p_booking_id: a.bookingId,
        p_note: a.note ?? null,
      })
    )
  )

/** Admin discount: `free` makes the whole price the discount; else `amount` baht off (0 removes it). */
export const useSetBookingDiscount = () =>
  useBookingMutation(
    async (a: { bookingId: string; amount: number; free: boolean }) =>
      unwrap(
        await supabase.rpc('set_booking_discount', {
          p_booking_id: a.bookingId,
          p_amount: Math.round(a.amount),
          p_free: a.free,
        })
      )
  )

// ------------------------------------------------------------------ dashboard

export type EventStats = {
  event: McEvent
  total: number
  available: number
  held: number
  booked: number
  blocked: number
  revenue: number
  awaitingReview: number
  money: MoneyStats
  cases: CaseRow[]
  /** every booking of the event (any status) */
  bookings: CaseBooking[]
  /** tables each booking holds now, by booking id (all events) */
  tableCount: ReadonlyMap<string, number>
  /** table changes made in the back office, oldest first */
  changes: TableChange[]
}

export function useDashboardStats() {
  return useQuery({
    queryKey: qk.stats,
    queryFn: async () => {
      const [events, tables, bookings, bookingTables, ledger, slips, changes] =
        await Promise.all([
          supabase
            .from('events')
            .select('*')
            .in('status', ['draft', 'open', 'closed'])
            .order('created_at', { ascending: false }),
          supabase.from('tables').select('event_id,status'),
          supabase
            .from('bookings')
            .select(
              'id,event_id,booking_no,shop_name,customer_name,logo_path,status,subtotal_amount,discount_amount,is_free,total_amount,power_fee,paid_amount,confirmed_via'
            ),
          supabase.from('booking_tables').select('booking_id'),
          supabase
            .from('booking_payments')
            .select('id,booking_id,kind,amount,slip_id,voids_id,source'),
          supabase
            .from('payment_slips')
            .select('id,booking_id,status,reviewed_by,verify_status'),
          fetchTableChanges(),
        ])
      const evs = unwrap(events) as McEvent[]
      const ts = unwrap(tables) as Pick<BoothTable, 'event_id' | 'status'>[]
      const bs = unwrap(bookings) as CaseBooking[]
      const tableCount = new Map<string, number>()
      for (const r of unwrap(bookingTables) as { booking_id: string }[])
        tableCount.set(r.booking_id, (tableCount.get(r.booking_id) ?? 0) + 1)
      const pays = unwrap(ledger) as LedgerRow[]
      const slipMap = new Map(
        (unwrap(slips) as SlipRow[]).map((x) => [x.id, x])
      )
      return evs.map<EventStats>((event) => {
        const et = ts.filter((t) => t.event_id === event.id)
        const eb = bs.filter((b) => b.event_id === event.id)
        const count = (s: string) => et.filter((t) => t.status === s).length
        return {
          event,
          total: et.length,
          available: count('available'),
          held: count('held'),
          booked: count('booked'),
          blocked: count('blocked'),
          revenue: eb
            .filter((b) => b.status === 'confirmed')
            .reduce((s, b) => s + b.total_amount, 0),
          awaitingReview: eb.filter((b) => b.status === 'awaiting_review')
            .length,
          money: moneyStats(eb, tableCount, pays, slipMap),
          cases: confirmCases(eb, slipMap.values(), tableCount),
          bookings: eb,
          tableCount,
          changes: changes.filter((c) => c.event_id === event.id),
        }
      })
    },
  })
}

// ------------------------------------------------------------------ layout editor

const pickLayout = (t: BoothTable) => ({
  zone_id: t.zone_id,
  code: t.code,
  price_override: t.price_override,
  x: Math.round(t.x),
  y: Math.round(t.y),
  w: Math.round(t.w),
  h: Math.round(t.h),
  rotation: t.rotation,
  note: t.note,
})

/**
 * Save the editor's diff. Existing rows only get their layout columns written,
 * so a booking that changed a table's status meanwhile is never overwritten.
 */
export async function saveLayout(
  eventId: string,
  d: {
    newTables: BoothTable[]
    changedTables: BoothTable[]
    deletedTables: BoothTable[]
    shapes: LayoutShape[] | null
  }
) {
  if (d.deletedTables.length)
    unwrap(
      await supabase
        .from('tables')
        .delete()
        .in(
          'id',
          d.deletedTables.map((t) => t.id)
        )
    )
  // updates one by one keeps unrelated columns untouched; batches stay small in practice
  await Promise.all(
    d.changedTables.map(async (t) =>
      unwrap(await supabase.from('tables').update(pickLayout(t)).eq('id', t.id))
    )
  )
  if (d.newTables.length)
    unwrap(
      await supabase.from('tables').insert(
        d.newTables.map((t) => ({
          ...pickLayout(t),
          event_id: eventId,
          status: t.status === 'blocked' ? 'blocked' : 'available',
        }))
      )
    )
  if (d.shapes) await saveShapes(eventId, d.shapes)
}

/** Open or close tables for sale right away (only those not tied to a booking). */
export async function setTablesSaleStatus(
  ids: string[],
  status: 'available' | 'blocked'
) {
  return unwrap(
    await supabase
      .from('tables')
      .update({ status })
      .in('id', ids)
      .in('status', ['available', 'blocked'])
      .select('id')
  ) as { id: string }[]
}

/** Signed URLs for many shop logos at once (admin only), by storage path. */
export function useLogoUrls(paths: string[]) {
  const key = [...new Set(paths)].sort()
  return useQuery({
    queryKey: ['logo-urls', key],
    enabled: key.length > 0,
    staleTime: Infinity,
    // reuses last visit's URLs so the browser cache serves the images
    queryFn: () => signedUrls('logos', key),
  })
}
