// The shop's check-in QR in the booking confirmation email (Army 2026-12-21).
// Staff scan it at the vendor desk on the event day; the scan is the shop's signature that it came.
// Pure: no Deno or network, so it can be unit tested.
import { escapeHtml as e } from './template.ts'
import type { Lang } from './i18n.ts'

/** Content id of the inline QR image (Resend attachments[].content_id). */
export const CHECKIN_CID = 'checkin-qr'

/** The page the QR opens: the back office check-in page, with the booking's token. */
export const checkinUrl = (site: string, token: string) =>
  `${site.replace(/\/+$/, '')}/admin/checkin?t=${encodeURIComponent(token)}`

export const CHECKIN_T = {
  th: {
    title: 'QR Code เช็คอินร้านค้า',
    body: 'วันงานกรุณาแสดง QR Code นี้ที่จุดลงทะเบียน Vendor ให้เจ้าหน้าที่สแกน เพื่อลงชื่อเข้างานและรับป้ายร้าน (สแกนได้ทุกวันของงาน)',
    alt: 'QR Code เช็คอินร้านค้า',
    keep: 'QR Code นี้เป็นของร้านคุณเท่านั้น กรุณาอย่าส่งต่อ',
  },
  en: {
    title: 'Shop check-in QR code',
    body: 'On the event day, please show this QR code at the vendor registration desk. Staff will scan it to check you in and hand over your shop sign (it works on every day of the event).',
    alt: 'Shop check-in QR code',
    keep: 'This QR code belongs to your shop only. Please do not share it.',
  },
  'zh-Hant': {
    title: '店家報到 QR Code',
    body: '活動當天請於 Vendor 報到處出示此 QR Code，由工作人員掃描完成報到並領取店家識別牌（活動每天皆可使用）。',
    alt: '店家報到 QR Code',
    keep: '此 QR Code 僅供您的店家使用，請勿轉傳。',
  },
} satisfies Record<Lang, Record<string, string>>

/** The QR box: image (cid: in a sent email, data: in a preview) + booking number under it. */
export function checkinQrHtml(
  qrSrc: string,
  bookingNo: string,
  lang: Lang,
  colors: { accent: string; ink: string; muted: string }
): string {
  const t = CHECKIN_T[lang]
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 6px;">
<tr><td align="center">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border:2px solid ${colors.accent};border-radius:10px;">
<tr><td align="center" bgcolor="#ffffff" style="background:#ffffff;padding:14px 14px 10px;border-radius:10px;">
<div style="font-size:16px;line-height:22px;font-weight:700;color:${colors.accent};margin-bottom:8px;">${t.title}</div>
<img src="${e(qrSrc)}" width="220" height="220" alt="${e(t.alt)}" style="display:block;width:220px;height:220px;border:0;background:#ffffff;">
<div style="font-size:15px;line-height:22px;font-weight:700;letter-spacing:1px;color:${colors.ink};margin-top:6px;">${e(bookingNo)}</div>
</td></tr>
</table>
</td></tr>
</table>
<div style="font-size:15px;line-height:24px;color:${colors.ink};">${t.body}</div>
<div style="font-size:13px;line-height:20px;color:${colors.muted};margin-top:4px;">${t.keep}</div>`
}

export const checkinText = (lang: Lang) => [
  CHECKIN_T[lang].title,
  CHECKIN_T[lang].body,
]
