// "ได้รับการจองแล้ว รอชำระเงิน" email: sent once when a customer books without a slip.
// Same look as the partial-payment email. Pure: no Deno or network, so it can be unit tested.
import { type RenderedEmail, escapeHtml as e } from './template.ts'
import { dateTimeIn, fill, htmlLang, type Lang, moneyIn } from './i18n.ts'

export type ReceivedEmail = {
  booking_no: string
  customer_name: string
  shop_name: string | null
  total_amount: number
  /** the event's minimum (installment_min_percent), null without installments */
  min_percent: number | null
  /** the event's "pay in full by" date */
  due_at: string | null
  event_name: string | null
  tables: string[]
  /** the customer's pay page, null when the site URL is not configured */
  pay_url: string | null
}

const BRAND = '#d9232a'

const T = {
  th: {
    subject: 'ได้รับการจองแล้ว รอชำระเงิน {no}',
    heading: 'ได้รับการจองแล้ว รอชำระเงิน',
    tables: 'โต๊ะ',
    due: 'ยอดที่ต้องชำระ',
    unpaid:
      'การจองของคุณยังไม่ได้ชำระเงิน กรุณาโอนเงินแล้วแนบสลิปผ่านลิงก์ด้านล่าง',
    installments: 'ทยอยชำระได้ ขั้นต่ำ {min} ({p}%) เพื่อล็อกโต๊ะ',
    payBy: 'กรุณาชำระให้ครบภายใน {due}',
    dear: 'เรียนคุณ {name}',
    received: 'เราได้รับการจอง {no} ของคุณแล้ว',
    button: 'ชำระเงิน / แนบสลิป',
    private: 'ลิงก์นี้เป็นของการจองคุณเท่านั้น กรุณาอย่าส่งต่อ',
    privateShort: '(ลิงก์นี้เป็นของการจองคุณเท่านั้น)',
    footer:
      'การจองจะได้รับการยืนยันเมื่อชำระครบ และจะมีอีเมลยืนยันส่งถึงคุณอีกครั้ง',
    textTitle: 'ได้รับการจองแล้ว รอชำระเงิน – การจอง {no}',
  },
  en: {
    subject: 'Booking received, waiting for payment {no}',
    heading: 'Booking received, waiting for payment',
    tables: 'Tables',
    due: 'Amount due',
    unpaid:
      "Your booking hasn't been paid yet. Please transfer the money and attach the slip with the link below.",
    installments:
      'You can pay in parts: at least {min} ({p}%) holds your tables.',
    payBy: 'Please pay in full by {due}.',
    dear: 'Dear {name}',
    received: 'We have received your booking {no}.',
    button: 'Pay / attach a slip',
    private: 'This link is for your booking only. Please do not share it.',
    privateShort: '(This link is for your booking only.)',
    footer:
      "Your booking will be confirmed once it is paid in full, and we'll email you a confirmation.",
    textTitle: 'Booking received, waiting for payment – booking {no}',
  },
  'zh-Hant': {
    subject: '已收到預訂，等待付款 {no}',
    heading: '已收到預訂，等待付款',
    tables: '攤位',
    due: '應付金額',
    unpaid: '您的預訂尚未付款，請轉帳後透過下方連結上傳轉帳單據。',
    installments: '可分期付款，最低 {min}（{p}%）即可保留攤位。',
    payBy: '請於 {due} 前付清。',
    dear: '{name} 您好',
    received: '我們已收到您的預訂 {no}。',
    button: '付款 / 上傳單據',
    private: '此連結僅供您的預訂使用，請勿轉傳。',
    privateShort: '（此連結僅供您的預訂使用）',
    footer: '付清後您的預訂即會確認，我們將再寄送確認信給您。',
    textTitle: '已收到預訂，等待付款 – 訂單 {no}',
  },
}

export const subjectReceived = (p: ReceivedEmail, lang: Lang = 'th') =>
  fill(T[lang].subject, { no: p.booking_no }) +
  (p.event_name ? ` – ${p.event_name}` : '')

export function renderReceived(
  p: ReceivedEmail,
  lang: Lang = 'th'
): RenderedEmail {
  const t = T[lang]
  const baht = (n: number) => moneyIn(lang, n)
  const due = dateTimeIn(lang, p.due_at)
  const minAmount =
    p.min_percent == null
      ? null
      : Math.ceil((p.total_amount * p.min_percent) / 100)

  const lines: [string, string][] = []
  if (p.tables.length) lines.push([t.tables, p.tables.join(', ')])
  lines.push([t.due, baht(p.total_amount)])

  const notes: string[] = [t.unpaid]
  if (minAmount != null && minAmount < p.total_amount)
    notes.push(
      fill(t.installments, { min: baht(minAmount), p: p.min_percent ?? '' })
    )
  if (due) notes.push(fill(t.payBy, { due }))

  const row = (l: string, r: string, strong = false) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;${strong ? 'font-weight:700;' : ''}">${e(l)}</td>` +
    `<td align="right" style="padding:8px 0;border-bottom:1px solid #eee;${strong ? 'font-weight:700;' : ''}">${e(r)}</td></tr>`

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

  return { subject: subjectReceived(p, lang), html, text }
}
