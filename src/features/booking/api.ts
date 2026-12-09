import { useMutation, useQuery } from '@tanstack/react-query'
import type { Locale } from '@/lib/i18n/locales'
import { dbError } from '@/lib/i18n/translate'
import { LOGO_MAX_PX, LONG_CACHE, shrinkImage } from '@/lib/shrink-image'
import { signedUrls } from '@/lib/signed-urls'
import { supabase, unwrap } from '@/lib/supabase'
import type {
  BookingStatus,
  BoothTable,
  LayoutShape,
  McEvent,
  Zone,
} from '@/features/events/data/types'
import { devSlipMock } from './dev-slip'

/** Event columns the public pages use (leaves out the admin note and timestamps). */
const PUBLIC_EVENT_COLS =
  'id,name,slug,venue,starts_at,ends_at,status,hold_minutes,floorplan_url,canvas_width,canvas_height,bank_info,bank_name,bank_account_no,bank_account_name,power_fee,product_categories,contact_email,contact_line,installment_min_percent,installment_due_at,countdown_at,countdown_label,alert_text,alert_enabled,logo_url,venue_photos'
const ZONE_COLS = 'id,event_id,name,prefix,color,price,sort_order'
const SHAPE_COLS = 'id,event_id,kind,label,color,x,y,w,h'

/** Everything a customer needs to see the plan of one event. */
export function usePublicEvent(slug: string) {
  return useQuery({
    queryKey: ['public-event', slug],
    // the event and its layout rarely change while someone books
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const event = unwrap(
        await supabase
          .from('events')
          .select(PUBLIC_EVENT_COLS)
          .eq('slug', slug)
          .maybeSingle()
      ) as McEvent | null
      if (!event) return null
      const [zones, shapes] = await Promise.all([
        supabase
          .from('zones')
          .select(ZONE_COLS)
          .eq('event_id', event.id)
          .order('sort_order'),
        supabase
          .from('layout_shapes')
          .select(SHAPE_COLS)
          .eq('event_id', event.id),
      ])
      return {
        event,
        zones: unwrap(zones) as Zone[],
        shapes: unwrap(shapes) as LayoutShape[],
      }
    },
  })
}

export function useOpenEvents() {
  return useQuery({
    queryKey: ['public-events'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('events')
          .select(PUBLIC_EVENT_COLS)
          .in('status', ['open', 'closed'])
          .order('starts_at', { ascending: true, nullsFirst: false })
      ) as McEvent[],
  })
}

export type BookingForm = {
  shop_name: string
  customer_name: string
  phone: string
  email: string
  line_id: string
  product_category: string
  needs_power: boolean
  note: string
}

export type CreatedBooking = {
  booking_id: string
  booking_no: string
  total_amount: number
  expires_at: string | null
  /** secret for the customer's pay page /pay/<token> */
  pay_token: string
  /** the slip check; missing when the customer booked without a slip (pays later) */
  verify?: SlipCheck
  /** the phone used to book, so the customer can send a new slip right away */
  phone?: string
}

/** Where a booking's money stands, as verify-slip reports it after a slip. */
export type PaymentState = {
  status: BookingStatus
  paid: number
  total: number
  min_percent: number | null
  min_amount: number
  due_at: string | null
  expires_at: string | null
  pay_token: string
  /** what this slip added */
  counted?: number
}

/** What the verify-slip Edge Function says about a slip. */
export type SlipCheck = {
  result: 'passed' | 'failed' | 'error' | 'skipped'
  confirmed: boolean
  message: string
  /** the slip failed and was rejected; a new one can be sent (no time limit) */
  rejected?: boolean
  /** always null now: bookings no longer expire */
  retry_until?: string | null
  /** failed slips so far on this booking */
  attempts?: number
  /** the 3rd failed slip: the booking was cancelled and its tables freed */
  cancelled?: boolean
  attempts_left?: number
  /** the slip was genuine and its amount was added to the booking's paid total */
  counted?: boolean
  payment?: PaymentState | null
}

/**
 * Check a slip with Slip2Go (server side). Never throws: when the check cannot run,
 * the slip simply waits for an admin, as before.
 */
export async function checkSlip(
  target: { slipId: string } | { bookingId: string }
): Promise<SlipCheck> {
  const mock = devSlipMock()
  const body = {
    ...('slipId' in target
      ? { slip_id: target.slipId }
      : { booking_id: target.bookingId }),
    // dev toggle: the server ignores it unless SLIP2GO_ALLOW_MOCK=true
    ...(mock && { mock }),
  }
  const { data, error } = await supabase.functions.invoke<SlipCheck>(
    'verify-slip',
    { body }
  )
  if (error || !data?.result)
    return {
      result: 'error',
      confirmed: false,
      message: 'ตรวจสลิปอัตโนมัติไม่ได้ ผู้จัดจะตรวจให้',
    }
  return data
}

const extOf = (f: File) => f.name.split('.').pop()?.toLowerCase() || 'jpg'

async function upload(bucket: 'slips' | 'logos', folder: string, file: File) {
  // slips stay untouched: the slip check reads their QR code
  if (bucket === 'logos') file = await shrinkImage(file, { max: LOGO_MAX_PX })
  const path = `${folder}/${crypto.randomUUID()}.${extOf(file)}`
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, cacheControl: LONG_CACHE })
  if (error) throw new Error(error.message)
  return path
}

/**
 * Upload the slip (if any) and logo, then book the tables in one database call.
 * Without a slip the booking waits for payment (no time limit) and the customer pays later
 * through the pay link; the database emails that link.
 */
export function useCreateBooking() {
  return useMutation({
    mutationFn: async (a: {
      eventId: string
      tableIds: string[]
      form: BookingForm
      slip: File | null
      slipAmount: number | null
      logo: File | null
      /** the page language: the customer's emails use it */
      locale: Locale
    }) => {
      const [slipPath, logoPath] = await Promise.all([
        a.slip ? upload('slips', a.eventId, a.slip) : Promise.resolve(null),
        a.logo ? upload('logos', a.eventId, a.logo) : Promise.resolve(null),
      ])
      const rows = unwrap(
        await supabase.rpc('create_booking', {
          p_event_id: a.eventId,
          p_table_ids: a.tableIds,
          p_customer_name: a.form.customer_name,
          p_phone: a.form.phone,
          p_email: a.form.email || null,
          p_line_id: a.form.line_id || null,
          p_shop_name: a.form.shop_name || null,
          p_note: a.form.note || null,
          p_product_category: a.form.product_category || null,
          p_needs_power: a.form.needs_power,
          p_logo_path: logoPath,
          p_slip_path: slipPath,
          p_slip_amount:
            !slipPath || a.slipAmount == null ? null : Math.round(a.slipAmount),
          p_locale: a.locale,
        })
      ) as CreatedBooking[]
      const booking = rows[0]
      if (!slipPath) return { ...booking, phone: a.form.phone }
      const verify = await checkSlip({ bookingId: booking.booking_id })
      return { ...booking, verify, phone: a.form.phone }
    },
  })
}

/** Send a slip from the pay page or the booking's done screen (by the booking's pay token). */
export function useSubmitSlip() {
  return useMutation({
    mutationFn: async (a: {
      token: string
      folder: string
      file: File
      amount: number | null
    }) => {
      const path = await upload('slips', a.folder, a.file)
      const slipId = unwrap(
        await supabase.rpc('submit_payment_slip', {
          p_token: a.token,
          p_image_path: path,
          p_amount: a.amount == null ? null : Math.round(a.amount),
        })
      ) as string
      return checkSlip({ slipId })
    },
  })
}

// ------------------------------------------------------------------ pay page

export type PayPage = {
  booking_no: string
  status: BookingStatus
  shop_name: string | null
  customer_name: string
  /** full price before any discount */
  subtotal_amount: number
  discount_amount: number
  is_free: boolean
  /** what must be paid: full price less the discount */
  total_amount: number
  paid_amount: number
  power_fee: number
  expires_at: string | null
  created_at: string
  event: Pick<
    McEvent,
    | 'name'
    | 'slug'
    | 'bank_name'
    | 'bank_account_no'
    | 'bank_account_name'
    | 'bank_info'
    | 'hold_minutes'
    | 'installment_min_percent'
    | 'installment_due_at'
  >
  tables: { code: string; price: number }[]
  payments: {
    id: string
    kind: 'slip' | 'cash' | 'refund'
    amount: number
    created_at: string
  }[]
  slips: {
    id: string
    status: 'pending' | 'rejected'
    amount: number | null
    created_at: string
    reject_reason: string | null
    verify_status: string | null
  }[]
}

export const payPageKey = (token: string) => ['pay-page', token] as const

export function usePayPage(token: string) {
  return useQuery({
    queryKey: payPageKey(token),
    queryFn: async () =>
      unwrap(
        await supabase.rpc('payment_page', { p_token: token })
      ) as PayPage | null,
  })
}

/** booking no. + phone -> pay token, through the rate-limited booking-lookup function. */
export function useLookupBooking() {
  return useMutation({
    mutationFn: async (a: { bookingNo: string; phone: string }) => {
      const { data, error } = await supabase.functions.invoke<{
        token?: string
        error?: string
      }>('booking-lookup', {
        body: { booking_no: a.bookingNo.trim(), phone: a.phone },
      })
      if (data?.token) return data.token
      // non-2xx: the function's own message is in the response body
      let msg = data?.error
      const ctx = (error as { context?: Response } | null)?.context
      if (!msg && ctx && typeof ctx.json === 'function')
        msg = (
          (await ctx.json().catch(() => null)) as { error?: string } | null
        )?.error
      throw new Error(msg ?? 'ค้นหาไม่ได้ในตอนนี้ ลองใหม่อีกครั้ง')
    },
  })
}

/** Translate the database's English errors for customers (Thai unless a locale is given). */
export function friendlyError(msg: string, locale: Locale = 'th') {
  return dbError(locale, msg)
}

export const priceOf = (t: BoothTable, zones: Zone[]) =>
  t.price_override ?? zones.find((z) => z.id === t.zone_id)?.price ?? 0

/** A confirmed shop shown on its tables in the public plan. */
export type BoothLogo = {
  url: string
  shopName: string | null
  /** groups the tables of one booking */
  bookingId: string | null
}

/**
 * Logos (and shop names) of confirmed bookings, by table id, as short-lived signed URLs.
 * `bookedKey` changes whenever a table turns booked, so the list refreshes with the plan.
 */
export function useBookedLogos(eventId: string, bookedKey: string) {
  return useQuery({
    queryKey: ['booked-logos', eventId, bookedKey],
    enabled: bookedKey.length > 0,
    // bookedKey changes when a table turns booked; nothing else needs a refetch
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const logos = new Map<string, BoothLogo>()
      const { data, error } = await supabase.rpc('booked_logos', {
        p_event_id: eventId,
      })
      // logos are a nice extra: never break the plan over them
      if (error || !data?.length) return logos
      // shop_name and booking_id come from a newer migration: may be missing
      const rows = data as {
        table_id: string
        logo_path: string
        shop_name?: string | null
        booking_id?: string | null
      }[]
      // same URL as last visit while it is valid, so the browser cache serves the image
      const urlOf = await signedUrls(
        'logos',
        rows.map((r) => r.logo_path)
      ).catch(() => new Map<string, string>())
      for (const r of rows) {
        const url = urlOf.get(r.logo_path)
        if (url)
          logos.set(r.table_id, {
            url,
            shopName: r.shop_name?.trim() || null,
            bookingId: r.booking_id ?? null,
          })
      }
      return logos
    },
  })
}
