import { describe, expect, it } from 'vitest'
import type {
  BookingPayment,
  BookingWithDetails,
  PaymentSlip,
} from '@/features/events/data/types'
import { buildJourney } from './journey'

const t = (m: number) => new Date(Date.UTC(2026, 11, 6, 10, m)).toISOString()

const booking = (over: Partial<BookingWithDetails> = {}) =>
  ({
    status: 'pending_payment',
    created_at: t(0),
    updated_at: t(0),
    total_amount: 2000,
    confirmed_at: null,
    confirmation_email_status: null,
    confirmation_email_sent_at: null,
    received_email_sent_at: null,
    is_free: false,
    event: null,
    payment_slips: [],
    booking_payments: [],
    ...over,
  }) as BookingWithDetails

const slip = (over: Partial<PaymentSlip>): PaymentSlip =>
  ({
    id: 's1',
    status: 'pending',
    amount: 2000,
    created_at: t(1),
    added_by: null,
    reviewed_by: null,
    reviewed_at: null,
    verified_at: null,
    verify_status: null,
    verify_message: null,
    reject_reason: null,
    verified_amount: null,
    ...over,
  }) as PaymentSlip

const pay = (over: Partial<BookingPayment>): BookingPayment =>
  ({
    id: 'p1',
    kind: 'slip',
    amount: 2000,
    voids_id: null,
    note: null,
    created_at: t(2),
    ...over,
  }) as BookingPayment

describe('buildJourney', () => {
  it('a new booking has only been booked', () => {
    const j = buildJourney(booking())
    expect(j.path).toEqual(['pending_payment'])
    expect(j.events).toHaveLength(1)
  })

  it('slip passed by Slip2Go: booked -> review -> confirmed', () => {
    const j = buildJourney(
      booking({
        status: 'confirmed',
        confirmed_at: t(2),
        confirmation_email_status: 'sent',
        confirmation_email_sent_at: t(3),
        payment_slips: [
          slip({
            status: 'approved',
            verify_status: 'passed',
            verified_at: t(2),
          }),
        ],
        booking_payments: [pay({ slip_id: 's1' })],
      })
    )
    expect(j.path).toEqual(['pending_payment', 'awaiting_review', 'confirmed'])
    expect(j.events.map((e) => e.title)).toEqual([
      'ลูกค้าจองโต๊ะ',
      'ลูกค้าส่งสลิป',
      'Slip2Go ตรวจผ่าน',
      'นับยอดจากสลิป',
      'ส่งอีเมลยืนยันการจอง',
    ])
  })

  it('auto-rejected slip, then a good one with installments', () => {
    const j = buildJourney(
      booking({
        status: 'confirmed',
        confirmed_at: t(20),
        event: {
          id: 'e',
          name: 'x',
          installment_min_percent: 50,
          installment_due_at: null,
        },
        payment_slips: [
          slip({
            id: 'a',
            status: 'rejected',
            verify_status: 'failed',
            verified_at: t(1),
            created_at: t(1),
          }),
          slip({
            id: 'b',
            amount: 1000,
            status: 'approved',
            verify_status: 'passed',
            created_at: t(5),
            verified_at: t(5),
          }),
          slip({
            id: 'c',
            amount: 1000,
            status: 'approved',
            verify_status: 'passed',
            created_at: t(20),
            verified_at: t(20),
          }),
        ],
        booking_payments: [
          pay({ id: 'p1', amount: 1000, created_at: t(5) }),
          pay({ id: 'p2', amount: 1000, created_at: t(20) }),
        ],
      })
    )
    expect(j.path).toEqual([
      'pending_payment',
      'awaiting_review',
      'rejected',
      'pending_payment',
      'awaiting_review',
      'partially_paid',
      'awaiting_review',
      'confirmed',
    ])
    expect(j.moves[0]).toEqual({
      from: 'pending_payment',
      to: 'awaiting_review',
    })
  })

  it('free booking is confirmed without money', () => {
    const j = buildJourney(
      booking({
        status: 'confirmed',
        total_amount: 0,
        is_free: true,
        confirmed_at: t(9),
      })
    )
    expect(j.path).toEqual(['pending_payment', 'confirmed'])
    expect(j.events[1].title).toBe('แอดมินให้ฟรี ยืนยันการจอง')
  })

  it('a cancelled booking ends at cancelled, timed by its last change', () => {
    const j = buildJourney(booking({ status: 'cancelled', updated_at: t(30) }))
    expect(j.path).toEqual(['pending_payment', 'cancelled'])
    const last = j.events[j.events.length - 1]
    expect(last.approx).toBe(true)
    expect(last.at).toBe(t(30))
  })

  it('a voided payment takes the money back out', () => {
    const j = buildJourney(
      booking({
        booking_payments: [
          pay({ id: 'p1', kind: 'cash', amount: 2000, created_at: t(2) }),
          pay({
            id: 'p2',
            kind: 'void',
            amount: 2000,
            voids_id: 'p1',
            created_at: t(3),
          }),
        ],
        status: 'partially_paid',
      })
    )
    expect(j.events[2].detail).toContain('รวมจ่ายแล้ว ฿0')
    expect(j.path).toEqual(['pending_payment', 'confirmed', 'partially_paid'])
  })
})

describe('buildJourney: who confirmed', () => {
  it('adds the admin to the confirmed step', () => {
    const j = buildJourney(
      booking({
        status: 'confirmed',
        confirmed_at: t(5),
        is_free: true,
        total_amount: 0,
        confirmed_via: 'admin',
        confirmed_by_email: 'army@example.com',
      })
    )
    const step = j.events.find((e) => e.to === 'confirmed')
    expect(step?.detail).toContain('ยืนยันโดย army@example.com')
  })

  it('marks an automatic confirmation', () => {
    const j = buildJourney(
      booking({
        status: 'confirmed',
        confirmed_at: t(5),
        total_amount: 0,
        confirmed_via: 'free',
        confirmed_by_email: null,
      })
    )
    const step = j.events.find((e) => e.to === 'confirmed')
    expect(step?.detail).toContain('อัตโนมัติ')
  })
})
