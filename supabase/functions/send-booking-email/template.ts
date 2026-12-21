// Booking confirmation email: pure functions, no Deno or network, so it can be unit tested.
import { fill, htmlLang, type Lang, moneyIn } from './i18n.ts'
import { checkinQrHtml, checkinText } from './checkin.ts'

export type EmailBooking = {
  booking_no: string
  customer_name: string
  shop_name: string | null
  /** what the customer pays: the full price less any discount */
  total_amount: number
  /** the full price before the discount (missing on old callers: same as total_amount) */
  subtotal_amount?: number
  /** baht off, set by an admin */
  discount_amount?: number
  /** an admin made the booking free */
  is_free?: boolean
  power_fee: number
  needs_power: boolean
  event: {
    name: string
    venue: string | null
    starts_at: string | null
    ends_at: string | null
    contact_email: string | null
    contact_line: string | null
  } | null
  tables: { code: string; zone: string | null; price: number }[]
}

export type RenderedEmail = { subject: string; html: string; text: string }

const TZ = 'Asia/Bangkok'
const BRAND = '#d9232a'

export const escapeHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** "1,400 บาท" in Thai, "฿1,400" in English and Chinese. */
export const baht = (n: number, lang: Lang = 'th') => moneyIn(lang, n)

/** Words of the confirmation emails (this plain one and MAYUCARD 7). */
export const CONFIRM_T = {
  th: {
    discount: 'ส่วนลด',
    discountFree: 'ส่วนลด (ฟรี)',
    net: 'ยอดสุทธิ',
    paid: 'ยอดที่ชำระแล้ว',
    subject: 'ยืนยันการจอง {no}',
    confirmed: '✓ ยืนยันการจองเรียบร้อย',
    confirmedText: 'ยืนยันการจองเรียบร้อย',
    bookingNo: 'หมายเลขการจอง',
    zone: 'โซน {zone}',
    shop: 'ร้าน / แบรนด์',
    booker: 'ผู้จอง',
    power: 'ค่าไฟฟ้า',
    fullPrice: 'ราคาเต็ม',
    contact: 'ติดต่อผู้จัดงาน',
    email: 'อีเมล',
    call: 'ติดต่อ',
    lineOrPhone: 'LINE / โทร',
    show: 'กรุณาแสดงหมายเลขการจองนี้ที่จุดลงทะเบียนในวันงาน',
    auto: 'อีเมลนี้ส่งอัตโนมัติ',
    event: 'งาน',
    when: 'วันเวลา',
    venue: 'สถานที่',
    table: 'โต๊ะ {code}',
  },
  en: {
    discount: 'Discount',
    discountFree: 'Discount (free)',
    net: 'Net total',
    paid: 'Amount paid',
    subject: 'Booking confirmed {no}',
    confirmed: '✓ Booking confirmed',
    confirmedText: 'Booking confirmed',
    bookingNo: 'Booking number',
    zone: 'Zone {zone}',
    shop: 'Shop / brand',
    booker: 'Booked by',
    power: 'Electricity',
    fullPrice: 'Full price',
    contact: 'Contact the organiser',
    email: 'Email',
    call: 'Contact',
    lineOrPhone: 'LINE / phone',
    show: 'Please show this booking number at registration on the event day.',
    auto: 'This email was sent automatically.',
    event: 'Event',
    when: 'Date and time',
    venue: 'Venue',
    table: 'Table {code}',
  },
  'zh-Hant': {
    discount: '折扣',
    discountFree: '折扣（免費）',
    net: '應付淨額',
    paid: '已付金額',
    subject: '預訂已確認 {no}',
    confirmed: '✓ 預訂已確認',
    confirmedText: '預訂已確認',
    bookingNo: '訂單編號',
    zone: '{zone} 區',
    shop: '店名 / 品牌',
    booker: '預訂人',
    power: '電費',
    fullPrice: '原價',
    contact: '聯絡主辦方',
    email: '電子郵件',
    call: '聯絡方式',
    lineOrPhone: 'LINE / 電話',
    show: '活動當天請於報到處出示此訂單編號。',
    auto: '此郵件由系統自動寄出。',
    event: '活動',
    when: '日期時間',
    venue: '地點',
    table: '攤位 {code}',
  },
}

/** Full price, discount and the amount paid, for the money rows of a confirmation email. */
export function priceLines(b: EmailBooking, lang: Lang = 'th') {
  const t = CONFIRM_T[lang]
  const discount = Math.max(0, Number(b.discount_amount ?? 0))
  const subtotal = Number(b.subtotal_amount ?? b.total_amount + discount)
  return {
    discount,
    subtotal,
    discountLabel: b.is_free ? t.discountFree : t.discount,
    totalLabel: discount > 0 ? t.net : t.paid,
  }
}

const INTL: Record<Lang, string> = {
  th: 'th-TH',
  en: 'en-GB',
  'zh-Hant': 'zh-Hant-TW',
}
const dayFmt = (lang: Lang) =>
  new Intl.DateTimeFormat(INTL[lang], {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
const timeFmt = new Intl.DateTimeFormat('th-TH', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const WHEN_T = {
  th: { at: '{day} เวลา {time} น.', time: '{time} น.' },
  en: { at: '{day}, {time}', time: '{time}' },
  'zh-Hant': { at: '{day} {time}', time: '{time}' },
}

/** "วันเสาร์ที่ 5 ธันวาคม พ.ศ. 2569 เวลา 10:00–18:00 น." in Bangkok time; null when no start. */
export function eventDateText(
  startsAt: string | null,
  endsAt: string | null,
  lang: Lang = 'th'
): string | null {
  if (!startsAt) return null
  const s = new Date(startsAt)
  if (Number.isNaN(s.getTime())) return null
  const w = WHEN_T[lang]
  const days = dayFmt(lang)
  const sDay = days.format(s)
  const sTime = timeFmt.format(s)
  const e = endsAt ? new Date(endsAt) : null
  if (!e || Number.isNaN(e.getTime())) return fill(w.at, { day: sDay, time: sTime })
  const eDay = days.format(e)
  const eTime = timeFmt.format(e)
  if (sDay === eDay)
    return fill(w.at, { day: sDay, time: `${sTime}–${eTime}` })
  return `${sDay} ${fill(w.time, { time: sTime })} – ${eDay} ${fill(w.time, { time: eTime })}`
}

export const subjectFor = (b: EmailBooking, lang: Lang = 'th') =>
  fill(CONFIRM_T[lang].subject, { no: b.booking_no }) +
  (b.event?.name ? ` – ${b.event.name}` : '')

/** LINE OA ids (@xxx) become an add-friend link; anything else (a phone number) stays text. */
function lineLink(v: string): string | null {
  const t = v.trim()
  if (/^@[\w.-]+$/.test(t))
    return `https://line.me/R/ti/p/${encodeURIComponent(t)}`
  return null
}

function phoneLink(v: string): string | null {
  const digits = v.replace(/[\s-]/g, '')
  return /^\+?\d{9,12}$/.test(digits) ? `tel:${digits}` : null
}

/** @param checkinQr src of the shop's check-in QR image (cid:... when sent, data:... in a preview) */
export function renderConfirmation(
  b: EmailBooking,
  lang: Lang = 'th',
  checkinQr?: string
): RenderedEmail {
  const t = CONFIRM_T[lang]
  const money = (n: number) => baht(n, lang)
  const ev = b.event
  const when = ev ? eventDateText(ev.starts_at, ev.ends_at, lang) : null
  const showPower = b.needs_power && b.power_fee > 0
  const price = priceLines(b, lang)
  const contactEmail = ev?.contact_email?.trim() || null
  const contactLine = ev?.contact_line?.trim() || null
  const e = escapeHtml

  // ------------------------------------------------------------ html
  const row = (left: string, right: string, strong = false) =>
    `<tr><td style="padding:10px 0;border-bottom:1px solid #eee;${strong ? 'font-weight:700;' : ''}">${left}</td>` +
    `<td align="right" style="padding:10px 0;border-bottom:1px solid #eee;white-space:nowrap;${strong ? 'font-weight:700;' : ''}">${right}</td></tr>`

  const tableRows = b.tables
    .map((tb) =>
      row(
        `<strong>${e(tb.code)}</strong>${tb.zone ? ` <span style="color:#666;">· ${fill(t.zone, { zone: e(tb.zone) })}</span>` : ''}`,
        e(money(tb.price))
      )
    )
    .join('')

  const contactItems: string[] = []
  if (contactEmail)
    contactItems.push(
      `${t.email}: <a href="mailto:${e(contactEmail)}" style="color:${BRAND};">${e(contactEmail)}</a>`
    )
  if (contactLine) {
    const href = lineLink(contactLine) ?? phoneLink(contactLine)
    const label = lineLink(contactLine) ? 'LINE' : t.call
    contactItems.push(
      href
        ? `${label}: <a href="${e(href)}" style="color:${BRAND};">${e(contactLine)}</a>`
        : `${label}: ${e(contactLine)}`
    )
  }

  const html = `<!DOCTYPE html>
<html lang="${htmlLang(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(subjectFor(b, lang))}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Sarabun,'Noto Sans Thai',Tahoma,Arial,sans-serif;color:#18181b;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td align="center" style="background:${BRAND};padding:20px 24px;">
<div style="font-size:28px;font-weight:800;letter-spacing:4px;color:#ffffff;">MAYUCARD</div>
</td></tr>
<tr><td style="padding:28px 24px 8px;text-align:center;">
<div style="font-size:16px;color:#16a34a;font-weight:700;">${t.confirmed}</div>
<div style="font-size:14px;color:#666;margin-top:12px;">${t.bookingNo}</div>
<div style="font-size:34px;font-weight:800;letter-spacing:2px;margin-top:4px;">${e(b.booking_no)}</div>
</td></tr>
<tr><td style="padding:16px 24px;">
${ev ? `<div style="font-size:18px;font-weight:700;">${e(ev.name)}</div>` : ''}
${when ? `<div style="font-size:14px;color:#444;margin-top:4px;">${e(when)}</div>` : ''}
${ev?.venue ? `<div style="font-size:14px;color:#444;margin-top:2px;">${e(ev.venue)}</div>` : ''}
</td></tr>
<tr><td style="padding:0 24px 8px;font-size:14px;">
${b.shop_name ? `<div><span style="color:#666;">${t.shop}:</span> <strong>${e(b.shop_name)}</strong></div>` : ''}
<div><span style="color:#666;">${t.booker}:</span> ${e(b.customer_name)}</div>
</td></tr>
<tr><td style="padding:8px 24px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
${tableRows}
${showPower ? row(t.power, e(money(b.power_fee))) : ''}
${price.discount > 0 ? row(t.fullPrice, e(money(price.subtotal))) + row(price.discountLabel, e(`-${money(price.discount)}`)) : ''}
${row(price.totalLabel, e(money(b.total_amount)), true)}
</table>
</td></tr>
${
  contactItems.length
    ? `<tr><td style="padding:0 24px 20px;">
<div style="background:#fafafa;border:1px solid #eee;border-radius:8px;padding:12px 14px;font-size:14px;">
<div style="font-weight:700;margin-bottom:4px;">${t.contact}</div>
${contactItems.map((c) => `<div>${c}</div>`).join('\n')}
</div>
</td></tr>`
    : ''
}
${
  checkinQr
    ? `<tr><td style="padding:0 24px 20px;">${checkinQrHtml(checkinQr, b.booking_no, lang, { accent: BRAND, ink: '#18181b', muted: '#666666' })}</td></tr>`
    : ''
}
<tr><td style="padding:0 24px 24px;font-size:12px;color:#888;text-align:center;">
${t.show}<br>${t.auto}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  // ------------------------------------------------------------ text
  const lines = [
    'MAYUCARD',
    t.confirmedText,
    '',
    `${t.bookingNo}: ${b.booking_no}`,
  ]
  if (ev) lines.push(`${t.event}: ${ev.name}`)
  if (when) lines.push(`${t.when}: ${when}`)
  if (ev?.venue) lines.push(`${t.venue}: ${ev.venue}`)
  lines.push('')
  if (b.shop_name) lines.push(`${t.shop}: ${b.shop_name}`)
  lines.push(`${t.booker}: ${b.customer_name}`, '')
  for (const tb of b.tables)
    lines.push(
      `${fill(t.table, { code: tb.code })}${tb.zone ? ` (${fill(t.zone, { zone: tb.zone })})` : ''}: ${money(tb.price)}`
    )
  if (showPower) lines.push(`${t.power}: ${money(b.power_fee)}`)
  if (price.discount > 0)
    lines.push(
      `${t.fullPrice}: ${money(price.subtotal)}`,
      `${price.discountLabel}: -${money(price.discount)}`
    )
  lines.push(`${price.totalLabel}: ${money(b.total_amount)}`)
  if (contactEmail || contactLine) {
    lines.push('', t.contact)
    if (contactEmail) lines.push(`${t.email}: ${contactEmail}`)
    if (contactLine) lines.push(`${t.lineOrPhone}: ${contactLine}`)
  }
  if (checkinQr) lines.push('', ...checkinText(lang))
  lines.push('', t.show)

  return { subject: subjectFor(b, lang), html, text: lines.join('\n') }
}
