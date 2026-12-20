import { describe, expect, it } from 'vitest'
import { checkinUrl } from './checkin.ts'
import { renderMayucard7 } from './mayucard7.ts'
import { renderConfirmation, type EmailBooking } from './template.ts'

const QR = 'https://example.supabase.co/storage/v1/object/public/email-assets/mayucard7/qrcode.png'
const booking: EmailBooking = {
  booking_no: 'MC261222-AB12C',
  customer_name: 'สมชาย',
  shop_name: 'ร้านการ์ด',
  total_amount: 1500,
  power_fee: 0,
  needs_power: false,
  event: null,
  tables: [{ code: 'S01', zone: 'S', price: 1500 }],
}

describe('check-in QR in the confirmation email', () => {
  it('builds the back office link', () => {
    expect(checkinUrl('https://event.impiko.com/', 'abc123')).toBe(
      'https://event.impiko.com/admin/checkin?t=abc123'
    )
  })

  it('MAYUCARD 7: shows the QR only when given', () => {
    expect(renderMayucard7(booking, QR).html).not.toContain('cid:checkin-qr')
    const m = renderMayucard7(booking, QR, undefined, 'th', 'cid:checkin-qr')
    expect(m.html).toContain('src="cid:checkin-qr"')
    expect(m.html).toContain('QR Code เช็คอินร้านค้า')
    expect(m.text).toContain('QR Code เช็คอินร้านค้า')
  })

  it('default template, English', () => {
    const m = renderConfirmation(booking, 'en', 'data:image/png;base64,AAAA')
    expect(m.html).toContain('src="data:image/png;base64,AAAA"')
    expect(m.html).toContain('Shop check-in QR code')
  })
})
