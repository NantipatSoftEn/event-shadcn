import { describe, expect, it } from 'vitest'
import type { BookingWithDetails } from '@/features/events/data/types'
import { matchesMoneyFilter, moneyOf, unpaidDaysOf } from './payment-flags'

const now = new Date('2026-12-10T12:00:00Z')
const b = (over: Partial<BookingWithDetails> = {}) =>
  ({
    status: 'pending_payment',
    paid_amount: 0,
    total_amount: 2500,
    created_at: '2026-12-07T10:00:00Z',
    payment_flag: null,
    event: null,
    ...over,
  }) as BookingWithDetails

describe('unpaidDaysOf', () => {
  it('counts whole days since booking while nothing is paid', () => {
    expect(unpaidDaysOf(b(), now)).toBe(3)
    expect(unpaidDaysOf(b({ created_at: '2026-12-10T08:00:00Z' }), now)).toBe(0)
    expect(unpaidDaysOf(b({ status: 'rejected' }), now)).toBe(3)
  })

  it('is null once money is in, when confirmed or free, or when closed', () => {
    expect(unpaidDaysOf(b({ paid_amount: 100 }), now)).toBeNull()
    expect(unpaidDaysOf(b({ status: 'confirmed' }), now)).toBeNull()
    expect(unpaidDaysOf(b({ status: 'awaiting_review' }), now)).toBeNull()
    expect(unpaidDaysOf(b({ status: 'cancelled' }), now)).toBeNull()
    expect(unpaidDaysOf(b({ total_amount: 0 }), now)).toBeNull()
  })
})

it('the unpaid filter keeps only bookings with nothing paid', () => {
  expect(matchesMoneyFilter(moneyOf(b(), now), 'unpaid')).toBe(true)
  expect(
    matchesMoneyFilter(moneyOf(b({ paid_amount: 500 }), now), 'unpaid')
  ).toBe(false)
})
