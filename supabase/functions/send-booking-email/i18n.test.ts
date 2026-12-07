import { describe, expect, it } from 'vitest'
import { renderMayucard7 } from './mayucard7.ts'
import { renderPartial } from './partial.ts'
import { renderReceived } from './received.ts'
import { type EmailBooking, renderConfirmation } from './template.ts'
import { dateTimeIn, moneyIn, toLang } from './i18n.ts'

/** Thai letters, not the ฿ sign */
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/

const booking: EmailBooking = {
  booking_no: 'MC261208-AB12C',
  customer_name: 'Wang Xiaoming',
  shop_name: 'Card Shop',
  total_amount: 3000,
  power_fee: 0,
  needs_power: false,
  event: null,
  tables: [{ code: 'A01', zone: 'A', price: 3000 }],
}

describe('email languages', () => {
  it('reads the booking language, Thai by default', () => {
    expect(toLang('en')).toBe('en')
    expect(toLang(null)).toBe('th')
    expect(toLang('xx')).toBe('th')
  })

  it('formats money and dates', () => {
    expect(moneyIn('en', 1400)).toBe('฿1,400')
    expect(moneyIn('th', 1400.5, { satang: true })).toBe('1,400.50 บาท')
    expect(dateTimeIn('en', '2026-12-15T10:00:00Z')).toContain('15 December 2026')
    expect(dateTimeIn('zh-Hant', '2026-12-15T10:00:00Z')).toContain('2026年12月15日')
  })

  it('renders MAYUCARD 7 in English and Chinese', () => {
    const en = renderMayucard7(booking, 'https://x/qr.png', undefined, 'en')
    expect(en.subject).toBe('Booth booking confirmed – MAYUCARD 7 – MC261208-AB12C')
    expect(en.html).toContain('<html lang="en">')
    expect(en.text).toContain('19–20 December 2026')
    expect(en.text).not.toMatch(THAI)
    const zh = renderMayucard7(booking, 'https://x/qr.png', undefined, 'zh-Hant')
    expect(zh.subject).toBe('攤位預訂成功 – MAYUCARD 7 – MC261208-AB12C')
    expect(zh.text).toContain('2026年12月19–20日')
    expect(zh.text).not.toMatch(THAI)
  })

  it('renders the other customer emails without Thai', () => {
    const others = [
      renderConfirmation(booking, 'en'),
      renderPartial(
        {
          booking_no: 'MC1',
          customer_name: 'A',
          shop_name: null,
          total_amount: 2000,
          paid_amount: 500,
          just_paid: 500,
          min_percent: 50,
          hold_until: null,
          due_at: '2026-12-15T10:00:00Z',
          event_name: null,
          pay_url: 'https://x/pay/a',
        },
        'zh-Hant'
      ),
      renderReceived(
        {
          booking_no: 'MC1',
          customer_name: 'A',
          shop_name: null,
          total_amount: 2000,
          min_percent: 50,
          due_at: '2026-12-15T10:00:00Z',
          event_name: null,
          tables: ['A01'],
          pay_url: 'https://x/pay/a',
        },
        'en'
      ),
    ]
    for (const r of others) {
      expect(r.text).not.toMatch(THAI)
      expect(r.html).not.toMatch(THAI)
    }
  })
})
