import { describe, expect, it } from 'vitest'
import { type ReceivedEmail, renderReceived } from './received.ts'

const mail = (over: Partial<ReceivedEmail> = {}): ReceivedEmail => ({
  booking_no: 'MC261206-AB12C',
  customer_name: 'สมชาย <ใจดี>',
  shop_name: 'ร้านการ์ด',
  total_amount: 2500,
  min_percent: null,
  due_at: null,
  event_name: 'MAYUCARD7',
  tables: ['A01', 'A02'],
  pay_url: 'https://book.example.test/pay/abc',
  ...over,
})

describe('renderReceived', () => {
  it('shows the booking, amount due and the pay link', () => {
    const r = renderReceived(mail())
    expect(r.subject).toBe(
      'ได้รับการจองแล้ว รอชำระเงิน MC261206-AB12C – MAYUCARD7'
    )
    expect(r.text).toContain('โต๊ะ: A01, A02')
    expect(r.text).toContain('ยอดที่ต้องชำระ: 2,500 บาท')
    expect(r.text).toContain('https://book.example.test/pay/abc')
    expect(r.html).toContain('href="https://book.example.test/pay/abc"')
    expect(r.text).not.toContain('ขั้นต่ำ')
  })

  it('mentions the installment minimum and due date', () => {
    const r = renderReceived(
      mail({ min_percent: 50, due_at: '2026-12-15T10:00:00Z' })
    )
    expect(r.text).toContain('ขั้นต่ำ 1,250 บาท (50%)')
    expect(r.text).toContain('ภายใน 15 ธันวาคม')
  })

  it('escapes customer data and leaves the link out without a site URL', () => {
    const r = renderReceived(mail({ pay_url: null }))
    expect(r.html).toContain('สมชาย &lt;ใจดี&gt;')
    expect(r.html).not.toContain('/pay/')
  })
})
