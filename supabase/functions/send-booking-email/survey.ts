// Survey invitation email (Army 2026-12-21): the MAYUCARD 7 look (logo, red/black, footer) with
// new content: thanks for joining, the shop's booking in short, and a big "ทำแบบประเมิน" button.
// Event name / date / venue come from the event, so it works for later events too.
// Pure: no Deno or network, so it can be unit tested.
import { escapeHtml as e, eventDateText, type RenderedEmail } from './template.ts'
import { fill, htmlLang, type Lang } from './i18n.ts'

const RED = '#c8102e'
const RED_DARK = '#9e0b23'
const BLACK = '#111111'
const MUTED = '#555555'
const LINE_SOFT = '#e6e6e6'

export type SurveyShop = {
  booking_no: string
  shop_name: string | null
  customer_name: string
  booths: string[]
}

export type SurveyEmail = {
  event: {
    name: string
    venue: string | null
    starts_at: string | null
    ends_at: string | null
  } | null
  /** every booking of this email address in the event (one email lists them all) */
  shops: SurveyShop[]
  survey_title: string
  /** the personal link: /survey/<code>?r=<token> */
  url: string
  /** "ข้อความเพิ่มเติม" typed by the admin, same in every language; optional */
  note?: string | null
}

export const SURVEY_T = {
  th: {
    subject: 'ขอเชิญทำแบบประเมินงาน {event} – {shop}',
    preheader: 'ขอบคุณที่ร่วมงาน {event} รบกวนสละเวลา 2–3 นาทีทำแบบประเมิน',
    heading: 'งานนี้เป็นอย่างไรบ้าง?',
    body: 'ขอบคุณที่ร่วมเป็นส่วนหนึ่งของงาน {event} รบกวนสละเวลา 2–3 นาทีทำแบบประเมิน เพื่อให้งานครั้งหน้าดียิ่งขึ้นสำหรับทุกร้าน',
    button: 'ทำแบบประเมิน',
    yourBooking: 'การจองของคุณ',
    bookingNo: 'หมายเลขการจอง',
    shop: 'ร้านค้า / แบรนด์',
    booths: 'บูธ',
    noLink: 'หากกดปุ่มไม่ได้ คัดลอกลิงก์นี้ไปเปิดในเบราว์เซอร์',
    personal: 'ลิงก์นี้เป็นลิงก์เฉพาะร้านของคุณ กรุณาอย่าส่งต่อ',
    sign: 'ขอบคุณที่ช่วยให้งานของเราดีขึ้น',
    auto: 'อีเมลฉบับนี้ส่งโดยระบบอัตโนมัติ',
  },
  en: {
    subject: 'Tell us about {event} – {shop}',
    preheader: 'Thank you for joining {event}. Could you spare 2–3 minutes for a short survey?',
    heading: 'How was the event?',
    body: 'Thank you for being part of {event}. Could you spare 2–3 minutes for a short survey? Your answers help us make the next event better for every shop.',
    button: 'Take the survey',
    yourBooking: 'Your booking',
    bookingNo: 'Booking number',
    shop: 'Shop / brand',
    booths: 'Booth',
    noLink: "If the button doesn't work, copy this link into your browser.",
    personal: 'This link is for your shop only. Please do not forward it.',
    sign: 'Thank you for helping us improve.',
    auto: 'This email was sent automatically.',
  },
  'zh-Hant': {
    subject: '{event} 活動問卷邀請 – {shop}',
    preheader: '感謝您參與 {event}，誠摯邀請您花 2–3 分鐘填寫問卷。',
    heading: '這次活動體驗如何？',
    body: '感謝您參與 {event}。誠摯邀請您花 2–3 分鐘填寫問卷，協助我們讓下一次活動對每家店都更好。',
    button: '填寫問卷',
    yourBooking: '您的預訂',
    bookingNo: '訂單編號',
    shop: '店名 / 品牌',
    booths: '攤位',
    noLink: '若無法點擊按鈕，請將此連結複製到瀏覽器開啟。',
    personal: '此連結僅限貴店使用，請勿轉寄。',
    sign: '感謝您協助我們做得更好。',
    auto: '此郵件由系統自動寄出。',
  },
} satisfies Record<Lang, Record<string, string>>

const shopNames = (m: SurveyEmail) =>
  [...new Set(m.shops.map((s) => s.shop_name?.trim() || s.customer_name.trim()))]
    .filter(Boolean)
    .join(', ')

export const subjectSurvey = (m: SurveyEmail, lang: Lang = 'th') =>
  fill(SURVEY_T[lang].subject, {
    event: m.event?.name?.trim() || 'MAYUCARD',
    shop: shopNames(m) || '-',
  }).replace(/ – -$/, '')

/** Required data that is missing; a send with any is refused. */
export function missingSurvey(m: SurveyEmail): string[] {
  const out: string[] = []
  if (!m.url) out.push('ลิงก์แบบประเมิน')
  if (!m.shops.length) out.push('การจอง')
  return out
}

/**
 * @param logoUrl public URL of the MAYUCARD logo; without it the header is text only
 */
export function renderSurvey(
  m: SurveyEmail,
  logoUrl?: string,
  lang: Lang = 'th'
): RenderedEmail {
  const t = SURVEY_T[lang]
  const event = m.event?.name?.trim() || 'MAYUCARD'
  const when = m.event ? eventDateText(m.event.starts_at, m.event.ends_at, lang) : null
  const venue = m.event?.venue?.trim() || null
  const subject = subjectSurvey(m, lang)
  const note = m.note?.trim() || null
  const wrap = 'word-break:break-word;overflow-wrap:anywhere;'

  const row = (label: string, value: string, strong = false) =>
    `<tr>
<td valign="top" style="padding:8px 12px 8px 0;border-bottom:1px solid ${LINE_SOFT};color:${MUTED};font-size:14px;line-height:21px;width:38%;">${label}</td>
<td valign="top" style="padding:8px 0;border-bottom:1px solid ${LINE_SOFT};color:${BLACK};font-size:15px;line-height:21px;${strong ? 'font-weight:700;' : ''}${wrap}">${value}</td>
</tr>`

  const shopTables = m.shops
    .map(
      (s) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;">
${row(t.shop, e(s.shop_name?.trim() || s.customer_name || '-'), true)}
${row(t.bookingNo, e(s.booking_no))}
${row(t.booths, e(s.booths.join(', ') || '-'))}
</table>`
    )
    .join('')

  const button = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 8px;">
<tr><td align="center">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" bgcolor="${RED}" style="background:${RED};border-radius:10px;">
<a href="${e(m.url)}" target="_blank" style="display:inline-block;padding:16px 40px;font-size:19px;line-height:22px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:10px;border:1px solid ${RED_DARK};">${t.button} →</a>
</td></tr>
</table>
</td></tr>
</table>`

  const html = `<!DOCTYPE html>
<html lang="${htmlLang(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${e(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Sarabun,'Noto Sans Thai',Tahoma,Arial,sans-serif;color:${BLACK};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;">${e(fill(t.preheader, { event }))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;">
<tr><td align="center" style="padding:16px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid ${LINE_SOFT};border-radius:12px;overflow:hidden;">
${
  logoUrl
    ? `<tr><td align="center" style="padding:0;background:#ffffff;">
<img src="${e(logoUrl)}" width="600" alt="MAYUCARD" style="display:block;width:100%;max-width:600px;height:auto;border:0;">
</td></tr>`
    : ''
}
<tr><td align="center" style="background:#ffffff;padding:22px 20px 18px;border-bottom:4px solid ${RED};">
<div style="font-size:34px;line-height:42px;font-weight:800;letter-spacing:1px;color:${RED};${wrap}">${e(event)}</div>
${when ? `<div style="font-size:14px;line-height:21px;color:${BLACK};margin-top:6px;">${e(when)}</div>` : ''}
${venue ? `<div style="font-size:14px;line-height:21px;color:${MUTED};">${e(venue)}</div>` : ''}
</td></tr>

<tr><td align="center" style="padding:26px 24px 0;">
<div style="font-size:22px;line-height:30px;font-weight:700;color:${BLACK};">${t.heading}</div>
<div style="font-size:16px;line-height:26px;color:${BLACK};margin-top:10px;">${e(fill(t.body, { event }))}</div>
${note ? `<div style="font-size:16px;line-height:26px;color:${BLACK};margin-top:14px;padding:12px 14px;background:#fff5f6;border-left:4px solid ${RED};border-radius:6px;text-align:left;white-space:pre-line;${wrap}">${e(note)}</div>` : ''}
${button}
<div style="font-size:13px;line-height:20px;color:${MUTED};">${t.noLink}</div>
<div style="font-size:13px;line-height:20px;margin-top:2px;${wrap}"><a href="${e(m.url)}" target="_blank" style="color:${RED};">${e(m.url)}</a></div>
</td></tr>

<tr><td style="padding:18px 24px 4px;">
<div style="font-size:16px;line-height:24px;font-weight:700;color:${BLACK};border-left:4px solid ${RED};padding-left:10px;margin:8px 0 8px;">${t.yourBooking}</div>
${shopTables}
<div style="font-size:12px;line-height:18px;color:${MUTED};">${t.personal}</div>
</td></tr>

<tr><td align="center" style="padding:22px 24px 8px;">
<div style="font-size:16px;line-height:24px;font-weight:700;color:${RED};">${t.sign}</div>
<div style="font-size:14px;line-height:22px;font-weight:700;color:${BLACK};margin-top:6px;">MAYUCARD ORGANIZING TEAM</div>
<div style="font-size:12px;line-height:18px;letter-spacing:3px;color:${BLACK};font-weight:700;">BUY • SELL • TRADE • MEET</div>
</td></tr>
<tr><td align="center" style="padding:10px 24px 22px;font-size:12px;line-height:18px;color:#8a8a8a;">${t.auto}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const lines = [
    event,
    ...(when ? [when] : []),
    ...(venue ? [venue] : []),
    '',
    fill(t.body, { event }),
    ...(note ? ['', note] : []),
    '',
    `${t.button}: ${m.url}`,
    '',
    t.yourBooking,
    ...m.shops.flatMap((s) => [
      `${t.shop}: ${s.shop_name?.trim() || s.customer_name || '-'}`,
      `${t.bookingNo}: ${s.booking_no}`,
      `${t.booths}: ${s.booths.join(', ') || '-'}`,
      '',
    ]),
    t.personal,
    '',
    t.sign,
    'MAYUCARD ORGANIZING TEAM',
  ]
  return { subject, html, text: lines.join('\n') }
}
