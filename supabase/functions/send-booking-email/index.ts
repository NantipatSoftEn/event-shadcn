// send-booking-email: booking confirmation emails through Resend.
//
// Callers:
//  - the database trigger bookings_confirmed_email (pg_net), header x-email-hook-secret,
//    body { booking_id, kind: 'confirmation' }; queue_booking_email also sends kind 'partial'
//    (payment counted, more to pay) and 'received' (booked without a slip, once per booking)
//  - admins (Google sign-in listed in public.admins), with their user JWT:
//      { action: 'send', booking_id, kind: 'resend' }  -> send again ("ส่งอีเมลอีกครั้ง")
//      { action: 'preview', booking_id }               -> { subject, html, text }, nothing sent
//      { action: 'test', booking_id, to }              -> sends with "[ทดสอบ] ", booking untouched
//      { action: 'status' }                            -> Resend domain status, redirect, recent logs
//      { action: 'survey_preview', survey_id, booking_id, lang?, note? } -> survey email, nothing sent
//      { action: 'survey_test', survey_id, booking_id, to, lang?, note? } -> "[ทดสอบ] ", public link
//      { action: 'survey_send', survey_id, booking_ids, note?, resend? }  -> survey link emails
//        (one per customer email of the event; personal link /survey/<code>?r=<token>)
//
// Confirmation emails (and their test sends) carry the shop's check-in QR as an inline (cid:)
// image; it opens /admin/checkin?t=<bookings.checkin_token> (Army 2026-12-21).
//
// Secrets: RESEND_API_KEY (required to send), EMAIL_FROM (optional), EMAIL_REDIRECT_TO (optional:
// every email goes there instead), PUBLIC_SITE_URL (booking site, for pay-page links in the
// partial-payment email), EMAIL_HOOK_SECRET (optional: else read from Vault through
// public.email_hook_secret()). Deploy with --no-verify-jwt; this function checks callers itself.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { type EmailBooking, renderConfirmation } from './template.ts'
import { M7, missingM7, renderMayucard7 } from './mayucard7.ts'
import { renderPartial } from './partial.ts'
import { renderReceived } from './received.ts'
import { missingSurvey, renderSurvey, type SurveyEmail } from './survey.ts'
import { type Lang, toLang } from './i18n.ts'
import { CHECKIN_CID, checkinUrl } from './checkin.ts'
import QRCode from 'npm:qrcode@1.5.4'

const DOMAIN = 'event.impiko.com'
const DAILY_LIMIT = 100
const PUBLIC = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public`
const QR_URL = `${PUBLIC}/${M7.qrPath}`
const LOGO_URL = `${PUBLIC}/${M7.logoPath}`

type TemplateId = 'default' | 'mayucard7'
const templateOf = (t: unknown): TemplateId => (t === 'default' ? 'default' : 'mayucard7')

/**
 * MAYUCARD 7 is the main template (Army 2026-12-05); preview/test can still pick 'default'.
 * @param checkinQr src of the shop's check-in QR (Army 2026-12-21): cid:... when sent, data:... in a preview
 */
function render(b: EmailBooking, t: TemplateId, lang: Lang, checkinQr?: string) {
  if (t === 'mayucard7')
    return {
      ...renderMayucard7(b, QR_URL, LOGO_URL, lang, checkinQr),
      missing: missingM7(b),
    }
  return { ...renderConfirmation(b, lang, checkinQr), missing: [] as string[] }
}

/** The booking's check-in QR as a PNG data URL (opens /admin/checkin?t=<token>). */
async function checkinQrDataUrl(token: string): Promise<string> {
  return await QRCode.toDataURL(checkinUrl(siteUrl(), token), {
    width: 440,
    margin: 2,
    errorCorrectionLevel: 'M',
  })
}

/** Inline (cid:) QR attachment for Resend, plus the src to put in the html. */
async function checkinAttachment(token: string) {
  const dataUrl = await checkinQrDataUrl(token)
  return {
    src: `cid:${CHECKIN_CID}`,
    attachment: {
      content: dataUrl.slice(dataUrl.indexOf(',') + 1),
      filename: 'checkin-qr.png',
      content_type: 'image/png',
      content_id: CHECKIN_CID,
    } satisfies Attachment,
  }
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } }
)

const env = (k: string) => Deno.env.get(k)?.trim() || null
const fromAddress = () => env('EMAIL_FROM') ?? `MAYUCARD <booking@${DOMAIN}>`
const isEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function hookSecret() {
  const fromEnv = env('EMAIL_HOOK_SECRET')
  if (fromEnv) return fromEnv
  const { data } = await db.rpc('email_hook_secret')
  return (data as string | null) ?? null
}

// ---------------------------------------------------------------- data

type BookingRow = {
  id: string
  booking_no: string
  customer_name: string
  shop_name: string | null
  email: string | null
  total_amount: number
  subtotal_amount: number
  discount_amount: number
  is_free: boolean
  power_fee: number
  needs_power: boolean
  status: string
  paid_amount: number
  pay_token: string
  /** shop check-in QR token (column added 2026-12-22) */
  checkin_token: string | null
  expires_at: string | null
  confirmed_at: string | null
  confirmation_email_sent_at: string | null
  received_email_sent_at: string | null
  /** th / en / zh-Hant: the language the customer booked in (column added 2026-12-08) */
  locale: string | null
  event:
    | (NonNullable<EmailBooking['event']> & {
        installment_min_percent: number | null
        installment_due_at: string | null
      })
    | null
  booking_tables: {
    price: number
    table: { code: string; zone: { name: string } | null } | null
  }[]
}

async function loadBooking(id: string): Promise<BookingRow | null> {
  const { data, error } = await db
    .from('bookings')
    .select(
      'id, booking_no, customer_name, shop_name, email, total_amount, subtotal_amount, discount_amount, ' +
        'is_free, power_fee, needs_power, status, paid_amount, pay_token, checkin_token, expires_at, confirmed_at, ' +
        'confirmation_email_sent_at, received_email_sent_at, locale, ' +
        'event:events(name, venue, starts_at, ends_at, contact_email, contact_line, installment_min_percent, installment_due_at), ' +
        'booking_tables(price, table:tables(code, zone:zones(name)))'
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as unknown as BookingRow | null
}

const toEmailBooking = (b: BookingRow): EmailBooking => ({
  booking_no: b.booking_no,
  customer_name: b.customer_name,
  shop_name: b.shop_name,
  total_amount: b.total_amount,
  subtotal_amount: b.subtotal_amount,
  discount_amount: b.discount_amount,
  is_free: b.is_free,
  power_fee: b.power_fee,
  needs_power: b.needs_power,
  event: b.event,
  tables: b.booking_tables
    .map((t) => ({
      code: t.table?.code ?? '-',
      zone: t.table?.zone?.name ?? null,
      price: t.price,
    }))
    .sort((a, c) => a.code.localeCompare(c.code, 'th', { numeric: true })),
})

// ---------------------------------------------------------------- sending

type Kind =
  | 'confirmation'
  | 'resend'
  | 'test'
  | 'partial'
  | 'received'
  | 'survey'
  | 'survey_test'
type Attachment = {
  content: string
  filename: string
  content_type: string
  content_id: string
}
type SendResult = {
  ok: boolean
  id: string | null
  error: string | null
  to: string | null
  subject: string
}

async function deliver(opts: {
  bookingId: string | null
  kind: Kind
  intended: string | null
  subject: string
  html: string
  text: string
  replyTo: string | null
  idempotencyKey?: string
  attachments?: Attachment[]
}): Promise<SendResult> {
  const redirect = env('EMAIL_REDIRECT_TO')
  const to = redirect ?? opts.intended
  const subject = redirect
    ? `[ถึง: ${opts.intended ?? '-'}] ${opts.subject}`
    : opts.subject
  const key = env('RESEND_API_KEY')

  let result: SendResult
  if (!opts.intended)
    result = { ok: false, id: null, error: 'การจองนี้ไม่มีอีเมลลูกค้า', to, subject }
  else if (!key)
    result = {
      ok: false,
      id: null,
      error: 'ยังไม่ได้ตั้งค่า RESEND_API_KEY ใน Edge Function secrets',
      to,
      subject,
    }
  else {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          ...(opts.idempotencyKey && { 'Idempotency-Key': opts.idempotencyKey }),
        },
        body: JSON.stringify({
          from: fromAddress(),
          to: [to],
          subject,
          html: opts.html,
          text: opts.text,
          ...(opts.replyTo && { reply_to: opts.replyTo }),
          ...(opts.attachments?.length && { attachments: opts.attachments }),
        }),
      })
      const body = (await res.json().catch(() => ({}))) as {
        id?: string
        message?: string
        name?: string
      }
      result = res.ok
        ? { ok: true, id: body.id ?? null, error: null, to, subject }
        : {
            ok: false,
            id: null,
            error: `Resend ตอบ ${res.status}: ${body.message ?? body.name ?? 'ไม่ทราบสาเหตุ'}`,
            to,
            subject,
          }
    } catch (e) {
      result = {
        ok: false,
        id: null,
        error: `ติดต่อ Resend ไม่ได้: ${(e as Error).message}`,
        to,
        subject,
      }
    }
  }

  await db.from('email_logs').insert({
    booking_id: opts.bookingId,
    to_email: result.to,
    intended_email: opts.intended,
    subject: result.subject,
    kind: opts.kind,
    status: result.ok ? 'sent' : 'failed',
    resend_id: result.id,
    error: result.error,
  })
  return result
}

/** The check-in QR attachment; null (email still goes out without it) if it can't be made. */
async function checkinFor(b: BookingRow) {
  if (!b.checkin_token) return null
  try {
    return await checkinAttachment(b.checkin_token)
  } catch {
    return null
  }
}

/** Send the confirmation (or a resend) and record the outcome on the booking. */
async function sendForBooking(b: BookingRow, kind: 'confirmation' | 'resend') {
  // MAYUCARD 7 is the main template; fall back to the plain one only if required fields are missing.
  const lang = toLang(b.locale)
  const eb = toEmailBooking(b)
  const qr = await checkinFor(b)
  const m7 = render(eb, 'mayucard7', lang, qr?.src)
  const { missing: _missing, ...mail } = m7.missing.length
    ? render(eb, 'default', lang, qr?.src)
    : m7
  const r = await deliver({
    bookingId: b.id,
    kind,
    intended: b.email?.trim() || null,
    ...mail,
    attachments: qr ? [qr.attachment] : undefined,
    replyTo: b.event?.contact_email?.trim() || null,
    // a booking can be confirmed again after a table change: one key per confirmation
    idempotencyKey:
      kind === 'confirmation'
        ? `confirmation-${b.id}-${b.confirmed_at ?? ''}`
        : undefined,
  })
  await db
    .from('bookings')
    .update(
      r.ok
        ? {
            confirmation_email_status: 'sent',
            confirmation_email_error: null,
            confirmation_email_sent_at: new Date().toISOString(),
            confirmation_email_id: r.id,
          }
        : {
            confirmation_email_status: 'failed',
            confirmation_email_error: r.error,
          }
    )
    .eq('id', b.id)
  return r
}

/** "รับชำระบางส่วนแล้ว": paid / remaining / due date and the pay link. Booking columns untouched. */
async function sendPartial(b: BookingRow, paymentId: string | null) {
  let justPaid: number | null = null
  if (paymentId) {
    const { data } = await db
      .from('booking_payments')
      .select('amount')
      .eq('id', paymentId)
      .eq('booking_id', b.id)
      .maybeSingle()
    if (data) justPaid = Number(data.amount)
  }
  const site = env('PUBLIC_SITE_URL')?.replace(/\/+$/, '') ?? null
  const mail = renderPartial({
    booking_no: b.booking_no,
    customer_name: b.customer_name,
    shop_name: b.shop_name,
    total_amount: b.total_amount,
    paid_amount: Number(b.paid_amount),
    just_paid: justPaid,
    min_percent: b.event?.installment_min_percent ?? null,
    hold_until: b.status === 'pending_payment' ? b.expires_at : null,
    due_at: b.event?.installment_due_at ?? null,
    event_name: b.event?.name ?? null,
    pay_url: site ? `${site}/pay/${b.pay_token}` : null,
  }, toLang(b.locale))
  return deliver({
    bookingId: b.id,
    kind: 'partial',
    intended: b.email?.trim() || null,
    ...mail,
    replyTo: b.event?.contact_email?.trim() || null,
    idempotencyKey: paymentId ? `partial-${paymentId}` : undefined,
  })
}

/** "ได้รับการจองแล้ว รอชำระเงิน": booked without a slip; once per booking (received_email_sent_at). */
async function sendReceived(b: BookingRow) {
  const site = env('PUBLIC_SITE_URL')?.replace(/\/+$/, '') ?? null
  const mail = renderReceived({
    booking_no: b.booking_no,
    customer_name: b.customer_name,
    shop_name: b.shop_name,
    total_amount: b.total_amount,
    min_percent: b.event?.installment_min_percent ?? null,
    due_at: b.event?.installment_due_at ?? null,
    event_name: b.event?.name ?? null,
    tables: toEmailBooking(b).tables.map((t) => t.code),
    pay_url: site ? `${site}/pay/${b.pay_token}` : null,
  }, toLang(b.locale))
  const r = await deliver({
    bookingId: b.id,
    kind: 'received',
    intended: b.email?.trim() || null,
    ...mail,
    replyTo: b.event?.contact_email?.trim() || null,
    idempotencyKey: `received-${b.id}`,
  })
  if (r.ok)
    await db
      .from('bookings')
      .update({ received_email_sent_at: new Date().toISOString() })
      .eq('id', b.id)
      .is('received_email_sent_at', null)
  return r
}

// ---------------------------------------------------------------- survey links

type SurveyRow = {
  id: string
  event_id: string
  code: string
  title: string
  status: string
  opens_at: string | null
  closes_at: string | null
  max_responses: number | null
  event: SurveyEmail['event'] & { contact_email: string | null }
}

type EventBooking = {
  id: string
  booking_no: string
  customer_name: string
  shop_name: string | null
  email: string | null
  locale: string | null
  created_at: string
  booking_tables: { table: { code: string } | null }[]
}

type InviteRow = {
  id: string
  email_key: string
  token: string
  sent_at: string | null
  send_count: number
}

const siteUrl = () =>
  env('PUBLIC_SITE_URL')?.replace(/\/+$/, '') ?? `https://${DOMAIN}`
const emailKey = (s: string | null) => s?.trim().toLowerCase() || null
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function loadSurvey(id: string): Promise<SurveyRow | null> {
  const { data, error } = await db
    .from('surveys')
    .select(
      'id, event_id, code, title, status, opens_at, closes_at, max_responses, ' +
        'event:events(name, venue, starts_at, ends_at, contact_email)'
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as unknown as SurveyRow | null
}

/** Why real sends are refused (same rules as the public page), or null when it takes answers. */
async function surveyBlock(s: SurveyRow): Promise<string | null> {
  if (s.status === 'draft') return 'แบบประเมินยังเป็นร่าง เปิดรับก่อนจึงส่งได้'
  if (s.status === 'closed') return 'แบบประเมินปิดรับแล้ว'
  const now = Date.now()
  if (s.opens_at && now < new Date(s.opens_at).getTime())
    return 'แบบประเมินยังไม่ถึงเวลาเปิด'
  if (s.closes_at && now >= new Date(s.closes_at).getTime())
    return 'แบบประเมินหมดเวลาแล้ว'
  if (s.max_responses) {
    const { count } = await db
      .from('survey_responses')
      .select('id', { count: 'exact', head: true })
      .eq('survey_id', s.id)
    if ((count ?? 0) >= s.max_responses) return 'แบบประเมินครบจำนวนคำตอบแล้ว'
  }
  return null
}

/** Confirmed bookings of the event, grouped by customer email (oldest booking first). */
async function confirmedGroups(eventId: string) {
  const { data, error } = await db
    .from('bookings')
    .select(
      'id, booking_no, customer_name, shop_name, email, locale, created_at, booking_tables(table:tables(code))'
    )
    .eq('event_id', eventId)
    .eq('status', 'confirmed')
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as unknown as EventBooking[]
  const groups = new Map<string, EventBooking[]>()
  for (const b of rows) {
    const k = emailKey(b.email)
    if (!k) continue
    groups.set(k, [...(groups.get(k) ?? []), b])
  }
  return { rows, groups }
}

const booths = (b: EventBooking) =>
  b.booking_tables
    .map((t) => t.table?.code)
    .filter((c): c is string => !!c)
    .sort((a, c) => a.localeCompare(c, 'th', { numeric: true }))

const shopsOf = (group: EventBooking[]): SurveyEmail['shops'] =>
  group.map((b) => ({
    booking_no: b.booking_no,
    shop_name: b.shop_name,
    customer_name: b.customer_name,
    booths: booths(b),
  }))

const shopLabel = (group: EventBooking[]) =>
  group
    .map((b) => {
      const name = b.shop_name?.trim() || b.customer_name
      const codes = booths(b)
      return codes.length ? `${name} (${codes.join(', ')})` : name
    })
    .join(' · ')

function surveyMail(
  s: SurveyRow,
  group: EventBooking[],
  url: string,
  lang: Lang,
  note: string | null
) {
  const m: SurveyEmail = {
    event: s.event,
    shops: shopsOf(group),
    survey_title: s.title,
    url,
    note,
  }
  return { ...renderSurvey(m, LOGO_URL, lang), missing: missingSurvey(m) }
}

/** A booking's email group, for preview / test: the booking plus same-email confirmed ones. */
async function groupForBooking(s: SurveyRow, bookingId: string) {
  const { groups } = await confirmedGroups(s.event_id)
  for (const g of groups.values()) if (g.some((b) => b.id === bookingId)) return g
  // not confirmed / no email: preview it alone
  const { data } = await db
    .from('bookings')
    .select(
      'id, booking_no, customer_name, shop_name, email, locale, created_at, booking_tables(table:tables(code))'
    )
    .eq('id', bookingId)
    .maybeSingle()
  return data ? [data as unknown as EventBooking] : null
}

async function sentToday() {
  const bkk = 7 * 3600 * 1000
  const dayStart = new Date(
    Math.floor((Date.now() + bkk) / 86400000) * 86400000 - bkk
  ).toISOString()
  const { count } = await db
    .from('email_logs')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'sent')
    .gte('created_at', dayStart)
  return count ?? 0
}

type SurveySendResult = {
  booking_id: string
  email_key: string | null
  status: 'sent' | 'failed' | 'redirected' | 'skipped'
  reason: string | null
}

/**
 * One email per customer email of the event. booking_ids pick the groups (any booking of a
 * group picks the whole group). Already-sent groups are skipped unless resend.
 */
async function surveySend(
  s: SurveyRow,
  bookingIds: string[],
  note: string | null,
  resend: boolean
) {
  const { rows, groups } = await confirmedGroups(s.event_id)
  const { data: invRows, error } = await db
    .from('survey_invites')
    .select('id, email_key, token, sent_at, send_count')
    .eq('survey_id', s.id)
  if (error) throw new Error(error.message)
  const invites = new Map(
    ((invRows ?? []) as InviteRow[]).map((i) => [i.email_key, i])
  )
  const redirect = env('EMAIL_REDIRECT_TO')
  let remaining = DAILY_LIMIT - (await sentToday())
  const done = new Set<string>()
  const results: SurveySendResult[] = []
  let first = true

  for (const id of bookingIds) {
    const b = rows.find((r) => r.id === id)
    const key = emailKey(b?.email ?? null)
    const skip = (reason: string) =>
      results.push({ booking_id: id, email_key: key, status: 'skipped', reason })
    if (!b) {
      skip('ไม่ใช่การจองที่ยืนยันแล้วของงานนี้')
      continue
    }
    if (!key) {
      skip('ไม่มีอีเมล')
      continue
    }
    if (done.has(key)) {
      skip('อีเมลเดียวกับร้านก่อนหน้า (รวมไว้ในฉบับเดียวกันแล้ว)')
      continue
    }
    done.add(key)
    const existing = invites.get(key)
    if (existing?.sent_at && !resend) {
      skip('ส่งไปแล้ว')
      continue
    }
    if (remaining <= 0) {
      skip(`ครบโควตาวันนี้ (${DAILY_LIMIT} ฉบับ)`)
      continue
    }

    const group = groups.get(key) ?? [b]
    const { data: inv, error: upErr } = await db
      .from('survey_invites')
      .upsert(
        {
          survey_id: s.id,
          email_key: key,
          booking_ids: group.map((g) => g.id),
          shop_label: shopLabel(group),
        },
        { onConflict: 'survey_id,email_key' }
      )
      .select('id, email_key, token, sent_at, send_count')
      .single()
    if (upErr || !inv) {
      results.push({
        booking_id: id,
        email_key: key,
        status: 'failed',
        reason: upErr?.message ?? 'บันทึกไม่สำเร็จ',
      })
      continue
    }
    const invite = inv as InviteRow

    if (!first) await sleep(600) // Resend allows about 2 requests a second
    first = false
    const url = `${siteUrl()}/survey/${s.code}?r=${invite.token}`
    const { missing: _m, ...mail } = surveyMail(s, group, url, toLang(group[0].locale), note)
    const r = await deliver({
      bookingId: group[0].id,
      kind: 'survey',
      intended: group[0].email?.trim() || null,
      ...mail,
      replyTo: s.event?.contact_email?.trim() || null,
    })
    const status: SurveySendResult['status'] = !r.ok
      ? 'failed'
      : redirect
        ? 'redirected'
        : 'sent'
    if (r.ok) remaining--
    const now = new Date().toISOString()
    await db
      .from('survey_invites')
      .update({
        last_status: status,
        last_error: r.error,
        last_attempt_at: now,
        ...(status === 'sent' && {
          sent_at: now,
          send_count: invite.send_count + 1,
        }),
      })
      .eq('id', invite.id)
    results.push({ booking_id: id, email_key: key, status, reason: r.error })
  }
  return { results, remaining: Math.max(0, remaining), redirect_to: redirect }
}

// ---------------------------------------------------------------- status

async function resendGet(path: string, key: string) {
  const res = await fetch(`https://api.resend.com${path}`, {
    headers: { Authorization: `Bearer ${key}` },
  })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok)
    throw new Error(
      `Resend ตอบ ${res.status}: ${String(body.message ?? body.name ?? '')}`
    )
  return body
}

async function status() {
  const key = env('RESEND_API_KEY')
  let domain: unknown = null
  let domainError: string | null = null
  if (!key) domainError = 'ยังไม่ได้ตั้งค่า RESEND_API_KEY'
  else {
    try {
      const list = (await resendGet('/domains', key)) as {
        data?: { id: string; name: string }[]
      }
      const found = list.data?.find((d) => d.name === DOMAIN)
      if (!found) domainError = `ไม่พบโดเมน ${DOMAIN} ในบัญชี Resend`
      else domain = await resendGet(`/domains/${found.id}`, key)
    } catch (e) {
      domainError = (e as Error).message
    }
  }

  // start of today in Bangkok (UTC+7, no DST)
  const bkk = 7 * 3600 * 1000
  const dayStart = new Date(
    Math.floor((Date.now() + bkk) / 86400000) * 86400000 - bkk
  ).toISOString()
  const [{ data: logs }, { count }] = await Promise.all([
    db
      .from('email_logs')
      .select(
        'id, booking_id, to_email, intended_email, subject, kind, status, resend_id, error, created_at, booking:bookings(booking_no)'
      )
      .order('created_at', { ascending: false })
      .limit(20),
    db
      .from('email_logs')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'sent')
      .gte('created_at', dayStart),
  ])

  return {
    domain_name: DOMAIN,
    domain,
    domain_error: domainError,
    has_api_key: !!key,
    from: fromAddress(),
    redirect_to: env('EMAIL_REDIRECT_TO'),
    logs: logs ?? [],
    today_sent: count ?? 0,
    daily_limit: DAILY_LIMIT,
    templates: [
      { id: 'mayucard7', label: 'MAYUCARD 7 (ใช้กับอีเมลจริง)' },
      { id: 'default', label: 'แบบเดิม' },
    ],
    langs: ['th', 'en', 'zh-Hant'],
    qr_url: QR_URL,
    logo_url: LOGO_URL,
  }
}

// ---------------------------------------------------------------- handler

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const body = (await req.json().catch(() => ({}))) as {
    action?: string
    booking_id?: string
    payment_id?: string
    kind?: string
    to?: string
    template?: string
    /** preview / test: th, en or zh-Hant; default = the booking's own language */
    lang?: string
    survey_id?: string
    booking_ids?: string[]
    note?: string
    resend?: boolean
  }

  // ---- database trigger
  const given = req.headers.get('x-email-hook-secret')
  if (given) {
    const secret = await hookSecret()
    if (!secret || !sameText(given, secret))
      return json({ error: 'bad hook secret' }, 401)
    if (!body.booking_id) return json({ error: 'booking_id required' }, 400)
    const b = await loadBooking(body.booking_id)
    if (!b) return json({ error: 'booking not found' }, 404)
    if (body.kind === 'received') {
      if (b.received_email_sent_at) return json({ skipped: 'already sent' })
      if (b.status !== 'pending_payment')
        return json({ skipped: `status ${b.status}` })
      const r = await sendReceived(b)
      return json(r, r.ok ? 200 : 502)
    }
    if (body.kind === 'partial') {
      if (Number(b.paid_amount) >= b.total_amount)
        return json({ skipped: 'fully paid' })
      if (!['pending_payment', 'partially_paid'].includes(b.status))
        return json({ skipped: `status ${b.status}` })
      const r = await sendPartial(b, body.payment_id ?? null)
      return json(r, r.ok ? 200 : 502)
    }
    if (b.status !== 'confirmed') return json({ skipped: 'not confirmed' })
    if (b.confirmation_email_sent_at) return json({ skipped: 'already sent' })
    const r = await sendForBooking(b, 'confirmation')
    return json(r, r.ok ? 200 : 502)
  }

  // ---- admins
  const token =
    req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const { data: who } = await db.auth.getUser(token)
  if (!who?.user) return json({ error: 'ต้องเข้าสู่ระบบก่อน' }, 401)
  const { data: ok } = await db.rpc('is_admin_user', {
    p_user_id: who.user.id,
  })
  if (!ok) return json({ error: 'เฉพาะแอดมินเท่านั้น' }, 403)

  try {
    if (body.action === 'status') return json(await status())

    if (body.action?.startsWith('survey_')) {
      if (!body.survey_id) return json({ error: 'เลือกแบบประเมินก่อน' }, 400)
      const s = await loadSurvey(body.survey_id)
      if (!s) return json({ error: 'ไม่พบแบบประเมินนี้' }, 404)
      const note = body.note?.trim().slice(0, 1000) || null

      if (body.action === 'survey_send') {
        const ids = (body.booking_ids ?? []).filter((x) => typeof x === 'string')
        if (!ids.length) return json({ error: 'เลือกการจองก่อน' }, 400)
        if (ids.length > 20)
          return json({ error: 'ส่งได้ครั้งละไม่เกิน 20 รายการ' }, 400)
        const blocked = await surveyBlock(s)
        if (blocked) return json({ error: blocked }, 400)
        return json(await surveySend(s, ids, note, !!body.resend))
      }

      if (!body.booking_id) return json({ error: 'เลือกการจองก่อน' }, 400)
      const group = await groupForBooking(s, body.booking_id)
      if (!group) return json({ error: 'ไม่พบการจองนี้' }, 404)
      const lang = toLang(body.lang ?? group[0].locale)
      // preview / test use the public link: an answer through it is not tied to the shop
      const url = `${siteUrl()}/survey/${s.code}`
      const mail = surveyMail(s, group, url, lang, note)

      if (body.action === 'survey_preview')
        return json({ lang, recipients: group.length, ...mail })

      if (body.action === 'survey_test') {
        const to = body.to?.trim() ?? ''
        if (!isEmail(to)) return json({ error: 'อีเมลปลายทางไม่ถูกต้อง' }, 400)
        const { missing, ...rest } = mail
        if (missing.length)
          return json({ error: `ข้อมูลไม่ครบ: ${missing.join(', ')}` }, 400)
        return json(
          await deliver({
            bookingId: group[0].id,
            kind: 'survey_test',
            intended: to,
            ...rest,
            subject: `[ทดสอบ] ${rest.subject}`,
            replyTo: s.event?.contact_email?.trim() || null,
          })
        )
      }
      return json({ error: 'action แบบประเมินไม่ถูกต้อง' }, 400)
    }

    if (!body.booking_id) return json({ error: 'เลือกการจองก่อน' }, 400)
    const b = await loadBooking(body.booking_id)
    if (!b) return json({ error: 'ไม่พบการจองนี้' }, 404)

    const template = templateOf(body.template)
    const lang = toLang(body.lang ?? b.locale)
    if (body.action === 'preview') {
      // the preview shows the QR inline (data:), a sent email attaches it (cid:)
      const qr = b.checkin_token ? await checkinQrDataUrl(b.checkin_token) : undefined
      return json({ template, lang, ...render(toEmailBooking(b), template, lang, qr) })
    }

    if (body.action === 'test') {
      const to = body.to?.trim() ?? ''
      if (!isEmail(to)) return json({ error: 'อีเมลปลายทางไม่ถูกต้อง' }, 400)
      const qr = await checkinFor(b)
      const { missing, ...mail } = render(toEmailBooking(b), template, lang, qr?.src)
      if (missing.length)
        return json({ error: `ข้อมูลไม่ครบ: ${missing.join(', ')}` }, 400)
      const r = await deliver({
        bookingId: b.id,
        kind: 'test',
        intended: to,
        ...mail,
        subject: `[ทดสอบ] ${mail.subject}`,
        replyTo: b.event?.contact_email?.trim() || null,
        attachments: qr ? [qr.attachment] : undefined,
      })
      return json(r)
    }

    if (body.action === 'send') {
      if (b.status !== 'confirmed')
        return json({ error: 'ส่งได้เฉพาะการจองที่ยืนยันแล้ว' }, 400)
      return json(await sendForBooking(b, 'resend'))
    }

    return json(
      { error: 'action ต้องเป็น send, preview, test, status หรือ survey_*' },
      400
    )
  } catch (e) {
    return json({ error: (e as Error).message }, 500)
  }
})
