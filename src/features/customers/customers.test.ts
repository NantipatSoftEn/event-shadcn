import { describe, expect, it } from 'vitest'
import {
  buildCustomers,
  customerCodes,
  customerStats,
  DEFAULT_FILTERS,
  filterCustomers,
  type CustomerBooking,
} from './customers'

let n = 0
const b = (extra: Partial<CustomerBooking> = {}): CustomerBooking => {
  n += 1
  return {
    id: `b${n}`,
    booking_no: `MC2612-${n}`,
    event_id: 'e1',
    customer_name: `cust ${n}`,
    phone: `08100000${n}`,
    email: null,
    line_id: null,
    shop_name: `shop ${n}`,
    product_category: 'การ์ดเกม (TCG)',
    needs_power: false,
    logo_path: null,
    status: 'confirmed',
    total_amount: 1000,
    paid_amount: 1000,
    created_at: `2026-12-0${(n % 9) + 1}T10:00:00Z`,
    booking_tables: [{ table: { code: `A${n}` } }],
    ...extra,
  }
}

describe('buildCustomers', () => {
  it('groups by shop name ignoring case and spacing, newest contact wins', () => {
    const list = buildCustomers([
      b({
        shop_name: 'Mayu  Shop',
        customer_name: 'old',
        created_at: '2026-12-01T00:00:00Z',
      }),
      b({
        shop_name: ' mayu shop ',
        customer_name: 'new',
        email: 'a@b.c',
        created_at: '2026-12-05T00:00:00Z',
      }),
      b({ shop_name: 'Other' }),
    ])
    expect(list).toHaveLength(2)
    const mayu = list.find((c) => c.key === 'mayu shop')!
    expect(mayu.bookings).toHaveLength(2)
    expect(mayu.contactName).toBe('new')
    expect(mayu.email).toBe('a@b.c')
  })

  it('prefers an active booking for contact details', () => {
    const [c] = buildCustomers([
      b({
        shop_name: 'X',
        customer_name: 'active',
        created_at: '2026-12-01T00:00:00Z',
      }),
      b({
        shop_name: 'X',
        customer_name: 'cancelled',
        status: 'cancelled',
        created_at: '2026-12-05T00:00:00Z',
      }),
    ])
    expect(c.contactName).toBe('active')
  })

  it('flags a phone number used by another shop', () => {
    const list = buildCustomers([
      b({ shop_name: 'A', phone: '081-111-2222' }),
      b({ shop_name: 'B', phone: '0811112222' }),
      b({ shop_name: 'C' }),
    ])
    expect(list.find((c) => c.shopName === 'A')!.sharedPhoneShops).toEqual([
      'B',
    ])
    expect(list.find((c) => c.shopName === 'C')!.sharedPhoneShops).toEqual([])
  })
})

describe('filterCustomers', () => {
  const list = buildCustomers([
    b({
      shop_name: 'Alpha',
      phone: '089-123-4567',
      needs_power: true,
      logo_path: 'x.png',
    }),
    b({ shop_name: 'Beta', status: 'cancelled', product_category: 'อื่นๆ' }),
    b({ shop_name: 'Gamma', event_id: 'e2', line_id: 'gammaline' }),
    b({ shop_name: 'Gamma', event_id: 'e1' }),
  ])
  const names = (f: Partial<typeof DEFAULT_FILTERS>) =>
    filterCustomers(list, { ...DEFAULT_FILTERS, ...f }).map((c) => c.shopName)

  it('shows active shops by default', () => {
    expect(names({})).toEqual(['Alpha', 'Gamma'])
    expect(names({ status: 'inactive' })).toEqual(['Beta'])
    expect(names({ status: 'all' })).toHaveLength(3)
  })

  it('filters by event, category, power, logo and repeat', () => {
    expect(names({ eventId: 'e2' })).toEqual(['Gamma'])
    expect(names({ status: 'all', category: 'อื่นๆ' })).toEqual(['Beta'])
    expect(names({ power: 'yes' })).toEqual(['Alpha'])
    expect(names({ logo: 'no' })).toEqual(['Gamma'])
    expect(names({ repeat: 'yes' })).toEqual(['Gamma'])
  })

  it('searches phone with or without dashes, line id, table code', () => {
    expect(names({ q: '0891234567' })).toEqual(['Alpha'])
    expect(names({ q: '123-45' })).toEqual(['Alpha'])
    expect(names({ q: 'GAMMALINE' })).toEqual(['Gamma'])
    const code = list.find((c) => c.shopName === 'Alpha')!.bookings[0]
      .booking_tables![0].table!.code
    expect(names({ q: code.toLowerCase() })).toEqual(['Alpha'])
  })
})

describe('customerStats / customerCodes', () => {
  it('counts active, repeat and missing logos', () => {
    const list = buildCustomers([
      b({ shop_name: 'A', logo_path: 'a.png' }),
      b({ shop_name: 'B' }),
      b({ shop_name: 'B' }),
      b({ shop_name: 'C', status: 'expired' }),
    ])
    expect(customerStats(list, null)).toEqual({
      total: 3,
      active: 2,
      repeat: 1,
      noLogo: 1,
    })
  })

  it('lists codes of active bookings only', () => {
    const [c] = buildCustomers([
      b({ shop_name: 'A', booking_tables: [{ table: { code: 'B2' } }] }),
      b({
        shop_name: 'A',
        status: 'cancelled',
        booking_tables: [{ table: { code: 'Z9' } }],
      }),
      b({ shop_name: 'A', booking_tables: [{ table: { code: 'A10' } }] }),
    ])
    expect(customerCodes(c, null)).toEqual(['A10', 'B2'])
  })
})
