// MAYUCARD 7 (Christmas Party) booking confirmation email, from the brief
// "MAYUCARD-7-Booking-Confirmation-Brief-TH.docx". Event details are fixed for this event;
// booking details come from the booking. Pure: no Deno or network, so it can be unit tested.
import {
  type EmailBooking,
  type RenderedEmail,
  escapeHtml as e,
  priceLines,
} from './template.ts'
import { fill, htmlLang, type Lang, moneyIn } from './i18n.ts'
import { checkinQrHtml, checkinText } from './checkin.ts'

export const M7 = {
  title: 'MAYUCARD 7',
  theme: 'CHRISTMAS PARTY',
  kind: 'TRADING CARD & COLLECTIBLES EVENT',
  dates: '19–20 ธันวาคม 2569',
  venue: 'Terminal 21 Rama 3 ชั้น LG',
  hours: 'เวลาจัดงาน 12:00–22:00 น.',
  tradeNight: 'Trade Night 19:00–22:00 น.',
  lineGroup: 'MAYUCARD [VENDORS]',
  lineUrl:
    'https://line.me/ti/g2/MSSfummnjE1zbL-59AA6JOrgpzdalkqsf-F2cw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
  qrPath: 'email-assets/mayucard7/qrcode.png',
  logoPath: 'email-assets/mayucard7/logomayu.png',
}

// Army 2026-12-05: primary red, secondary black, white background everywhere.
const RED = '#c8102e'
const RED_DARK = '#9e0b23'
const BLACK = '#111111'
const INK = BLACK
const MUTED = '#555555'
const LINE_SOFT = '#e6e6e6'

/** 1,400 บาท / 1,400.50 บาท (฿1,400 in English and Chinese): two decimals only when there are satang. */
export function bahtM7(n: number, lang: Lang = 'th'): string {
  return moneyIn(lang, n, { satang: true })
}

/** Everything in the MAYUCARD 7 email that is written in a language. */
export const M7_T = {
  th: {
    subject: 'ยืนยันการจองบูธสำเร็จ – {title} – {no}',
    dates: '19–20 ธันวาคม 2569',
    venue: 'Terminal 21 Rama 3 ชั้น LG',
    hours: 'เวลาจัดงาน 12:00–22:00 น.',
    tradeNight: 'Trade Night 19:00–22:00 น.',
    thanks: 'ขอบคุณที่ร่วมเป็นส่วนหนึ่งของงาน {title} {rest}',
    thanksFree: 'ทีมงานยืนยันการจองบูธของท่านเรียบร้อยแล้ว',
    thanksPaid: 'ทีมงานได้รับการชำระเงินและยืนยันการจองบูธของท่านเรียบร้อยแล้ว',
    preheader:
      'ยืนยันการจองบูธ {no} เรียบร้อยแล้ว เข้ากลุ่ม {group} เพื่อรับข่าวก่อนวันงาน',
    confirmed: 'ยืนยันการจองบูธเรียบร้อยแล้ว',
    bookingNo: 'หมายเลขการจอง',
    details: 'รายละเอียดการจอง',
    shop: 'ร้านค้า / แบรนด์',
    booker: 'ชื่อผู้จอง',
    booths: 'หมายเลขบูธ / โซน',
    zone: 'โซน {zone}',
    booth: 'บูธ {code}',
    power: 'ค่าไฟฟ้า (ต่อร้าน)',
    fullPrice: 'ราคาเต็ม',
    event: 'รายละเอียดงาน',
    join: 'เข้าร่วมกลุ่ม {group}',
    joinBody:
      'ขอเชิญร้านค้าเข้าร่วมกลุ่ม LINE OpenChat เพื่อประสานงานกับทีมผู้จัดงานและรับข้อมูลเรื่องเวลาเข้าจัดบูธ การขนย้ายสินค้า จุดลงทะเบียนและรับป้าย Vendor ที่จอดรถ และประกาศก่อนวันงาน',
    noLink: 'หากกดลิงก์ไม่ได้ กรุณาสแกน QR Code ด้านล่าง',
    qrAlt: 'QR Code กลุ่ม LINE {group}',
    nameInGroup:
      'กรุณาตั้งชื่อในกลุ่มให้ตรงกับชื่อร้านค้าที่ลงทะเบียน เพื่อให้ทีมงานประสานงานได้สะดวก',
    nameInGroupShort: 'กรุณาตั้งชื่อในกลุ่มให้ตรงกับชื่อร้านค้าที่ลงทะเบียน',
    register: 'การลงทะเบียนวันงาน',
    registerBody:
      'กรุณาเก็บอีเมลฉบับนี้ไว้เป็นหลักฐาน และแสดงหมายเลขการจองแก่เจ้าหน้าที่ที่จุดลงทะเบียน Vendor',
    seeYou: 'แล้วพบกันที่ {title}!',
    auto: 'อีเมลฉบับนี้ส่งโดยระบบอัตโนมัติ',
  },
  en: {
    subject: 'Booth booking confirmed – {title} – {no}',
    dates: '19–20 December 2026',
    venue: 'Terminal 21 Rama 3, LG floor',
    hours: 'Event hours 12:00–22:00',
    tradeNight: 'Trade Night 19:00–22:00',
    thanks: 'Thank you for being part of {title}. {rest}',
    thanksFree: 'Our team has confirmed your booth booking.',
    thanksPaid: 'Our team has received your payment and confirmed your booth booking.',
    preheader:
      'Booth booking {no} is confirmed. Join {group} for news before the event.',
    confirmed: 'Your booth booking is confirmed',
    bookingNo: 'Booking number',
    details: 'Booking details',
    shop: 'Shop / brand',
    booker: 'Booked by',
    booths: 'Booth / zone',
    zone: 'Zone {zone}',
    booth: 'Booth {code}',
    power: 'Electricity (per shop)',
    fullPrice: 'Full price',
    event: 'Event details',
    join: 'Join {group}',
    joinBody:
      'Please join our LINE OpenChat group to coordinate with the organising team and get updates on booth set-up times, moving your goods in, vendor registration and badge pick-up, parking, and announcements before the event.',
    noLink: "If the link doesn't work, please scan the QR code below.",
    qrAlt: 'QR code for the LINE group {group}',
    nameInGroup:
      'Please use your registered shop name as your name in the group so our team can reach you easily.',
    nameInGroupShort: 'Please use your registered shop name in the group.',
    register: 'Registration on the event day',
    registerBody:
      'Please keep this email as proof and show your booking number to staff at the vendor registration desk.',
    seeYou: 'See you at {title}!',
    auto: 'This email was sent automatically.',
  },
  'zh-Hant': {
    subject: '攤位預訂成功 – {title} – {no}',
    dates: '2026年12月19–20日',
    venue: 'Terminal 21 Rama 3 LG 樓',
    hours: '活動時間 12:00–22:00',
    tradeNight: 'Trade Night 19:00–22:00',
    thanks: '感謝您參與 {title}。{rest}',
    thanksFree: '主辦團隊已確認您的攤位預訂。',
    thanksPaid: '主辦團隊已收到您的款項，並確認您的攤位預訂。',
    preheader: '攤位預訂 {no} 已確認，請加入 {group} 以接收活動前的消息。',
    confirmed: '攤位預訂已確認',
    bookingNo: '訂單編號',
    details: '預訂明細',
    shop: '店名 / 品牌',
    booker: '預訂人',
    booths: '攤位編號 / 區域',
    zone: '{zone} 區',
    booth: '攤位 {code}',
    power: '電費（每家店）',
    fullPrice: '原價',
    event: '活動資訊',
    join: '加入 {group}',
    joinBody:
      '誠摯邀請店家加入 LINE OpenChat 群組，以便與主辦團隊聯繫，並接收進場佈置時間、貨物搬運、報到及領取 Vendor 識別證、停車資訊與活動前公告。',
    noLink: '若無法開啟連結，請掃描下方 QR Code。',
    qrAlt: 'LINE 群組 {group} 的 QR Code',
    nameInGroup: '請將群組暱稱設為您登記的店名，方便團隊聯繫。',
    nameInGroupShort: '請將群組暱稱設為您登記的店名。',
    register: '活動當天報到',
    registerBody: '請保留此郵件作為憑證，並於 Vendor 報到處向工作人員出示訂單編號。',
    seeYou: '{title} 見！',
    auto: '此郵件由系統自動寄出。',
  },
}

export const subjectM7 = (b: EmailBooking, lang: Lang = 'th') =>
  fill(M7_T[lang].subject, { title: M7.title, no: b.booking_no })

/** Required data that is missing; the test page shows these, a send with any is refused. */
export function missingM7(b: EmailBooking): string[] {
  const m: string[] = []
  if (!b.booking_no?.trim()) m.push('หมายเลขการจอง')
  if (!b.customer_name?.trim()) m.push('ชื่อผู้จอง')
  if (!b.shop_name?.trim()) m.push('ชื่อร้านค้า / แบรนด์')
  if (!b.tables.length) m.push('หมายเลขบูธ')
  return m
}

/**
 * @param qrUrl public URL of the LINE group QR image
 * @param logoUrl public URL of the MAYUCARD logo; without it the header is text only
 * @param checkinQr src of the shop's check-in QR image (cid:... when sent, data:... in a preview);
 *   without it the registration section is text only
 */
export function renderMayucard7(
  b: EmailBooking,
  qrUrl: string,
  logoUrl?: string,
  lang: Lang = 'th',
  checkinQr?: string
): RenderedEmail {
  const t = M7_T[lang]
  const money = (n: number) => bahtM7(n, lang)
  const group = M7.lineGroup
  const showPower = b.needs_power && b.power_fee > 0
  const price = priceLines(b, lang)
  const thanks = fill(t.thanks, {
    title: M7.title,
    rest: b.is_free ? t.thanksFree : t.thanksPaid,
  })
  const subject = subjectM7(b, lang)
  const wrap = 'word-break:break-word;overflow-wrap:anywhere;'

  const row = (label: string, value: string, strong = false) =>
    `<tr>
<td valign="top" style="padding:10px 12px 10px 0;border-bottom:1px solid ${LINE_SOFT};color:${MUTED};font-size:15px;line-height:22px;width:38%;">${label}</td>
<td valign="top" style="padding:10px 0;border-bottom:1px solid ${LINE_SOFT};color:${INK};font-size:16px;line-height:22px;${strong ? 'font-weight:700;' : ''}${wrap}">${value}</td>
</tr>`

  const booths = b.tables
    .map(
      (tb) =>
        `<div style="${wrap}"><strong>${e(tb.code)}</strong>${tb.zone ? ` · ${fill(t.zone, { zone: e(tb.zone) })}` : ''}</div>`
    )
    .join('')

  const section = (title: string, body: string) =>
    `<tr><td style="padding:8px 24px 4px;">
<div style="font-size:18px;line-height:26px;font-weight:700;color:${BLACK};border-left:4px solid ${RED};padding-left:10px;margin:12px 0 8px;">${title}</div>
${body}
</td></tr>`

  const html = `<!DOCTYPE html>
<html lang="${htmlLang(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${e(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Sarabun,'Noto Sans Thai',Tahoma,Arial,sans-serif;color:${INK};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;">${fill(t.preheader, { no: e(b.booking_no), group: e(group) })}</div>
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
<div style="font-size:40px;line-height:46px;font-weight:800;letter-spacing:2px;color:${RED};">MAYUCARD 7</div>
<div style="font-size:16px;line-height:24px;font-weight:700;letter-spacing:4px;color:${BLACK};margin-top:6px;">${M7.theme}</div>
<div style="font-size:12px;line-height:18px;letter-spacing:1px;color:${MUTED};margin-top:2px;">${M7.kind}</div>
</td></tr>

<tr><td align="center" style="padding:26px 24px 6px;">
<div style="font-size:22px;line-height:30px;font-weight:700;color:${RED};">✓ ${t.confirmed}</div>
<div style="font-size:16px;line-height:25px;color:${INK};margin-top:10px;">${e(thanks)}</div>
</td></tr>

<tr><td align="center" style="padding:14px 24px 8px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border:2px solid ${RED};border-radius:10px;">
<tr><td align="center" style="padding:12px 22px;">
<div style="font-size:14px;line-height:20px;color:${MUTED};">${t.bookingNo}</div>
<div style="font-size:30px;line-height:38px;font-weight:800;letter-spacing:1px;color:${RED};-webkit-user-select:all;user-select:all;${wrap}">${e(b.booking_no)}</div>
</td></tr>
</table>
</td></tr>

${section(
  t.details,
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${row(t.shop, e(b.shop_name?.trim() || '-'))}
${row(t.booker, e(b.customer_name))}
${row(t.booths, booths || '-')}
${showPower ? row(t.power, e(money(b.power_fee))) : ''}
${price.discount > 0 ? row(t.fullPrice, e(money(price.subtotal))) + row(price.discountLabel, e(`-${money(price.discount)}`)) : ''}
${row(price.totalLabel, e(money(b.total_amount)), true)}
</table>`
)}

${section(
  t.event,
  `<div style="font-size:16px;line-height:26px;color:${INK};">
<div><strong>${t.dates}</strong></div>
<div>${t.venue}</div>
<div>${t.hours}</div>
<div style="color:${RED};font-weight:700;">${t.tradeNight}</div>
</div>`
)}

${section(
  fill(t.join, { group }),
  `<div style="font-size:16px;line-height:25px;color:${INK};">${t.joinBody}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 6px;">
<tr><td align="center">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" bgcolor="${RED}" style="background:${RED};border-radius:8px;">
<a href="${e(M7.lineUrl)}" target="_blank" style="display:inline-block;padding:13px 26px;min-height:18px;font-size:16px;line-height:18px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;border:1px solid ${RED_DARK};">${fill(t.join, { group })}</a>
</td></tr>
</table>
</td></tr>
</table>
<div style="font-size:14px;line-height:22px;color:${MUTED};text-align:center;">${t.noLink}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0;">
<tr><td align="center">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr><td bgcolor="#ffffff" style="background:#ffffff;padding:14px;border:1px solid #e5e5e5;border-radius:8px;">
<img src="${e(qrUrl)}" width="200" height="200" alt="${e(fill(t.qrAlt, { group }))}" style="display:block;width:200px;height:200px;border:0;background:#ffffff;">
</td></tr>
</table>
</td></tr>
</table>
<div style="font-size:15px;line-height:24px;color:${INK};">${t.nameInGroup}</div>`
)}

${section(
  t.register,
  `<div style="font-size:16px;line-height:25px;color:${INK};">${t.registerBody}</div>${
    checkinQr
      ? checkinQrHtml(checkinQr, b.booking_no, lang, {
          accent: RED,
          ink: INK,
          muted: MUTED,
        })
      : ''
  }`
)}

<tr><td align="center" style="padding:22px 24px 8px;">
<div style="font-size:18px;line-height:26px;font-weight:700;color:${RED};">${fill(t.seeYou, { title: M7.title })}</div>
<div style="font-size:14px;line-height:22px;font-weight:700;color:${INK};margin-top:6px;">MAYUCARD ORGANIZING TEAM</div>
<div style="font-size:12px;line-height:18px;letter-spacing:3px;color:${BLACK};font-weight:700;">BUY • SELL • TRADE • MEET</div>
</td></tr>
<tr><td align="center" style="padding:10px 24px 22px;font-size:12px;line-height:18px;color:#8a8a8a;">${t.auto}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const lines = [
    `${M7.title} · ${M7.theme}`,
    M7.kind,
    '',
    t.confirmed,
    thanks,
    '',
    `${t.bookingNo}: ${b.booking_no}`,
    '',
    t.details,
    `${t.shop}: ${b.shop_name?.trim() || '-'}`,
    `${t.booker}: ${b.customer_name}`,
    ...b.tables.map(
      (tb) =>
        `${fill(t.booth, { code: tb.code })}${tb.zone ? ` · ${fill(t.zone, { zone: tb.zone })}` : ''}`
    ),
    ...(showPower ? [`${t.power}: ${money(b.power_fee)}`] : []),
    ...(price.discount > 0
      ? [
          `${t.fullPrice}: ${money(price.subtotal)}`,
          `${price.discountLabel}: -${money(price.discount)}`,
        ]
      : []),
    `${price.totalLabel}: ${money(b.total_amount)}`,
    '',
    t.event,
    t.dates,
    t.venue,
    t.hours,
    t.tradeNight,
    '',
    fill(t.join, { group }),
    M7.lineUrl,
    t.nameInGroupShort,
    '',
    t.registerBody,
    ...(checkinQr ? checkinText(lang) : []),
    '',
    fill(t.seeYou, { title: M7.title }),
    'MAYUCARD ORGANIZING TEAM',
  ]

  return { subject, html, text: lines.join('\n') }
}
