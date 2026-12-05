// "ได้รับการจองแล้ว รอชำระเงิน" email: sent once when a customer books without a slip.
// Same look as the partial-payment email. Pure: no Deno or network, so it can be unit tested.
import { type RenderedEmail, baht, escapeHtml as e } from './template.ts'
import { thaiDateTime } from './partial.ts'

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

export const subjectReceived = (p: ReceivedEmail) =>
  `ได้รับการจองแล้ว รอชำระเงิน ${p.booking_no}${p.event_name ? ` – ${p.event_name}` : ''}`

export function renderReceived(p: ReceivedEmail): RenderedEmail {
  const due = thaiDateTime(p.due_at)
  const minAmount =
    p.min_percent == null
      ? null
      : Math.ceil((p.total_amount * p.min_percent) / 100)

  const lines: [string, string][] = []
  if (p.tables.length) lines.push(['โต๊ะ', p.tables.join(', ')])
  lines.push(['ยอดที่ต้องชำระ', baht(p.total_amount)])

  const notes: string[] = [
    'การจองของคุณยังไม่ได้ชำระเงิน กรุณาโอนเงินแล้วแนบสลิปผ่านลิงก์ด้านล่าง',
  ]
  if (minAmount != null && minAmount < p.total_amount)
    notes.push(
      `ทยอยชำระได้ ขั้นต่ำ ${baht(minAmount)} (${p.min_percent}%) เพื่อล็อกโต๊ะ`
    )
  if (due) notes.push(`กรุณาชำระให้ครบภายใน ${due}`)

  const row = (l: string, r: string, strong = false) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid #eee;${strong ? 'font-weight:700;' : ''}">${e(l)}</td>` +
    `<td align="right" style="padding:8px 0;border-bottom:1px solid #eee;${strong ? 'font-weight:700;' : ''}">${e(r)}</td></tr>`

  const html = `<!doctype html><html lang="th"><body style="margin:0;background:#f5f5f5;font-family:Sarabun,Tahoma,sans-serif;color:#1a1a1a;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;padding:28px;">
<tr><td>
<p style="margin:0 0 4px;color:${BRAND};font-weight:700;letter-spacing:1px;">${e(p.event_name ?? 'MAYUCARD')}</p>
<h1 style="margin:0 0 16px;font-size:22px;">ได้รับการจองแล้ว รอชำระเงิน</h1>
<p style="margin:0 0 16px;">เรียนคุณ ${e(p.customer_name)}${p.shop_name ? ` (${e(p.shop_name)})` : ''}<br>
เราได้รับการจอง <strong>${e(p.booking_no)}</strong> ของคุณแล้ว</p>
<table width="100%" cellpadding="0" cellspacing="0">${lines.map(([l, r], i) => row(l, r, i === lines.length - 1)).join('')}</table>
${notes.map((n) => `<p style="margin:16px 0 0;">${e(n)}</p>`).join('')}
${
  p.pay_url
    ? `<p style="margin:24px 0 8px;text-align:center;"><a href="${e(p.pay_url)}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;padding:12px 28px;border-radius:999px;font-weight:700;">ชำระเงิน / แนบสลิป</a></p>
<p style="margin:0;font-size:12px;color:#666;text-align:center;word-break:break-all;">${e(p.pay_url)}</p>
<p style="margin:8px 0 0;font-size:12px;color:#666;text-align:center;">ลิงก์นี้เป็นของการจองคุณเท่านั้น กรุณาอย่าส่งต่อ</p>`
    : ''
}
<p style="margin:24px 0 0;font-size:13px;color:#666;">การจองจะได้รับการยืนยันเมื่อชำระครบ และจะมีอีเมลยืนยันส่งถึงคุณอีกครั้ง</p>
</td></tr></table></td></tr></table></body></html>`

  const text = [
    `ได้รับการจองแล้ว รอชำระเงิน – การจอง ${p.booking_no}`,
    '',
    ...lines.map(([l, r]) => `${l}: ${r}`),
    '',
    ...notes,
    ...(p.pay_url
      ? ['', `ชำระเงิน / แนบสลิป: ${p.pay_url}`, '(ลิงก์นี้เป็นของการจองคุณเท่านั้น)']
      : []),
    '',
    'การจองจะได้รับการยืนยันเมื่อชำระครบ และจะมีอีเมลยืนยันส่งถึงคุณอีกครั้ง',
  ].join('\n')

  return { subject: subjectReceived(p), html, text }
}
