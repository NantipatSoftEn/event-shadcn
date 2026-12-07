// "รับชำระบางส่วนแล้ว" email: sent each time a payment is counted while the booking is not
// fully paid. Pure: no Deno or network, so it can be unit tested.
import { type RenderedEmail, escapeHtml as e } from './template.ts'
import { dateTimeIn, fill, htmlLang, type Lang, moneyIn } from './i18n.ts'

export type PartialEmail = {
  booking_no: string
  customer_name: string
  shop_name: string | null
  total_amount: number
  paid_amount: number
  /** what this payment added */
  just_paid: number | null
  /** the event's minimum (installment_min_percent), null without installments */
  min_percent: number | null
  /** when the booking is still below the minimum: tables are held until then */
  hold_until: string | null
  /** the event's "pay in full by" date */
  due_at: string | null
  event_name: string | null
  /** the customer's pay page, null when the site URL is not configured */
  pay_url: string | null
}

const BRAND = '#d9232a'

/** Thai date and time ("15 ธันวาคม 2569 17:00 น."); see dateTimeIn for other languages. */
export const thaiDateTime = (iso: string | null) => dateTimeIn('th', iso)

const T = {
  th: {
    subject: 'รับชำระบางส่วนแล้ว {no}',
    heading: 'รับชำระบางส่วนแล้ว',
    justPaid: 'รับชำระครั้งนี้',
    total: 'ยอดรวมที่ต้องชำระ',
    paid: 'ชำระแล้วทั้งหมด',
    left: 'คงเหลือ',
    stillOwe: 'ยังต้องชำระอีก {amount}',
    short: 'ยังขาดอีก {short} ถึงยอดขั้นต่ำ {min}',
    shortHold: ' กรุณาโอนเพิ่มภายใน {hold} มิฉะนั้นโต๊ะอาจถูกปล่อย',
    minReached: 'ชำระถึงยอดขั้นต่ำแล้ว โต๊ะของคุณถูกล็อกไว้ให้',
    due: 'กรุณาชำระส่วนที่เหลือให้ครบภายใน {due}',
    dear: 'เรียนคุณ {name}',
    received: 'เราได้รับเงินสำหรับการจอง {no} แล้ว',
    button: 'ชำระเพิ่ม / ดูประวัติการชำระ',
    private: 'ลิงก์นี้เป็นของการจองคุณเท่านั้น กรุณาอย่าส่งต่อ',
    privateShort: '(ลิงก์นี้เป็นของการจองคุณเท่านั้น)',
    footer:
      'การจองจะได้รับการยืนยันเมื่อชำระครบ และจะมีอีเมลยืนยันส่งถึงคุณอีกครั้ง',
    textTitle: 'รับชำระบางส่วนแล้ว – การจอง {no}',
  },
  en: {
    subject: 'Part payment received {no}',
    heading: 'Part payment received',
    justPaid: 'Received this time',
    total: 'Total due',
    paid: 'Paid so far',
    left: 'Left to pay',
    stillOwe: '{amount} is still to be paid.',
    short: '{short} more is needed to reach the minimum of {min}.',
    shortHold:
      ' Please transfer it by {hold}, or your tables may be released.',
    minReached: 'You have paid the minimum. Your tables are held for you.',
    due: 'Please pay the rest in full by {due}.',
    dear: 'Dear {name}',
    received: 'We have received a payment for booking {no}.',
    button: 'Pay more / see payment history',
    private: 'This link is for your booking only. Please do not share it.',
    privateShort: '(This link is for your booking only.)',
    footer:
      "Your booking will be confirmed once it is paid in full, and we'll email you a confirmation.",
    textTitle: 'Part payment received – booking {no}',
  },
  'zh-Hant': {
    subject: '已收到部分款項 {no}',
    heading: '已收到部分款項',
    justPaid: '本次收款',
    total: '應付總額',
    paid: '累計已付',
    left: '剩餘',
    stillOwe: '尚需支付 {amount}。',
    short: '距離最低金額 {min} 還差 {short}。',
    shortHold: '請於 {hold} 前補繳，否則攤位可能會被釋出。',
    minReached: '已付達最低金額，您的攤位已為您保留。',
    due: '請於 {due} 前付清剩餘款項。',
    dear: '{name} 您好',
    received: '我們已收到訂單 {no} 的款項。',
    button: '補繳款項 / 查看付款紀錄',
    private: '此連結僅供您的預訂使用，請勿轉傳。',
    privateShort: '（此連結僅供您的預訂使用）',
    footer: '付清後您的預訂即會確認，我們將再寄送確認信給您。',
    textTitle: '已收到部分款項 – 訂單 {no}',
  },
}

export function partialFigures(p: PartialEmail) {
  const paid = Number(p.paid_amount)
  const remaining = Math.max(0, p.total_amount - paid)
  const minAmount =
    p.min_percent == null
      ? p.total_amount
      : Math.ceil((p.total_amount * p.min_percent) / 100)
  return { paid, remaining, minAmount, shortOfMin: Math.max(0, minAmount - paid) }
}

export const subjectPartial = (p: PartialEmail, lang: Lang = 'th') =>
  fill(T[lang].subject, { no: p.booking_no }) +
  (p.event_name ? ` – ${p.event_name}` : '')

export function renderPartial(p: PartialEmail, lang: Lang = 'th'): RenderedEmail {
  const t = T[lang]
  const money = (n: number) => moneyIn(lang, Math.round(Number(n) * 100) / 100)
  const f = partialFigures(p)
  const due = dateTimeIn(lang, p.due_at)
  const hold = f.shortOfMin > 0 ? dateTimeIn(lang, p.hold_until) : null

  const lines: [string, string][] = []
  if (p.just_paid != null) lines.push([t.justPaid, money(p.just_paid)])
  lines.push([t.total, money(p.total_amount)])
  lines.push([t.paid, money(f.paid)])
  lines.push([t.left, money(f.remaining)])

  const notes: string[] = []
  if (p.min_percent == null)
    notes.push(fill(t.stillOwe, { amount: money(f.remaining) }))
  else if (f.shortOfMin > 0)
    notes.push(
      fill(t.short, { short: money(f.shortOfMin), min: money(f.minAmount) }) +
        (hold ? fill(t.shortHold, { hold }) : '')
    )
  else notes.push(t.minReached)
  if (due) notes.push(fill(t.due, { due }))

  const row = (l: string, r: string, strong = false) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;${strong ? 'font-weight:700;' : ''}">${e(l)}</td>` +
    `<td align="right" style="padding:8px 0;border-bottom:1px solid #eee;white-space:nowrap;${strong ? 'font-weight:700;' : ''}">${e(r)}</td></tr>`

  const html = `<!doctype html><html lang="${htmlLang(lang)}"><body style="margin:0;background:#f5f5f5;font-family:Sarabun,Tahoma,sans-serif;color:#1a1a1a;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;padding:28px;">
<tr><td>
<p style="margin:0 0 4px;color:${BRAND};font-weight:700;letter-spacing:1px;">${e(p.event_name ?? 'MAYUCARD')}</p>
<h1 style="margin:0 0 16px;font-size:22px;">${t.heading}</h1>
<p style="margin:0 0 16px;">${fill(t.dear, { name: e(p.customer_name) })}${p.shop_name ? ` (${e(p.shop_name)})` : ''}<br>
${fill(t.received, { no: `<strong>${e(p.booking_no)}</strong>` })}</p>
<table width="100%" cellpadding="0" cellspacing="0">${lines.map(([l, r], i) => row(l, r, i === lines.length - 1)).join('')}</table>
${notes.map((n) => `<p style="margin:16px 0 0;">${e(n)}</p>`).join('')}
${
  p.pay_url
    ? `<p style="margin:24px 0 8px;text-align:center;"><a href="${e(p.pay_url)}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;padding:12px 28px;border-radius:999px;font-weight:700;">${t.button}</a></p>
<p style="margin:0;font-size:12px;color:#666;text-align:center;word-break:break-all;">${e(p.pay_url)}</p>
<p style="margin:8px 0 0;font-size:12px;color:#666;text-align:center;">${t.private}</p>`
    : ''
}
<p style="margin:24px 0 0;font-size:13px;color:#666;">${t.footer}</p>
</td></tr></table></td></tr></table></body></html>`

  const text = [
    fill(t.textTitle, { no: p.booking_no }),
    '',
    ...lines.map(([l, r]) => `${l}: ${r}`),
    '',
    ...notes,
    ...(p.pay_url
      ? ['', `${t.button}: ${p.pay_url}`, t.privateShort]
      : []),
    '',
    t.footer,
  ].join('\n')

  return { subject: subjectPartial(p, lang), html, text }
}
