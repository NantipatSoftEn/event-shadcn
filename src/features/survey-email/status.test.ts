import { describe, expect, it } from 'vitest'
import type { SurveyInvite } from './api'
import { chunk, inviteRows, oneBookingPerEmail } from './status'

const invite = (over: Partial<SurveyInvite>): SurveyInvite => ({
  id: 'i',
  survey_id: 's',
  email_key: 'a@x.com',
  booking_ids: [],
  shop_label: null,
  last_status: null,
  last_error: null,
  last_attempt_at: null,
  sent_at: null,
  send_count: 0,
  responded_at: null,
  ...over,
})

const bookings = [
  { id: '1', email: ' A@x.com ' },
  { id: '2', email: 'a@x.com' },
  { id: '3', email: 'b@x.com' },
  { id: '4', email: null },
  { id: '5', email: 'c@x.com' },
  { id: '6', email: 'd@x.com' },
]

describe('inviteRows', () => {
  it('gives each booking its email group status', () => {
    const rows = inviteRows(bookings, [
      invite({
        email_key: 'a@x.com',
        sent_at: '2026-12-21',
        responded_at: '2026-12-21',
      }),
      invite({ email_key: 'b@x.com', sent_at: '2026-12-21' }),
      invite({ email_key: 'c@x.com', last_status: 'failed' }),
      invite({ email_key: 'd@x.com', last_status: 'redirected' }),
    ])
    expect(rows.map((r) => r.status)).toEqual([
      'answered',
      'answered',
      'sent',
      'no_email',
      'failed',
      'not_sent',
    ])
  })
})

describe('oneBookingPerEmail', () => {
  it('keeps the first booking of each email and drops no-email ones', () => {
    const rows = inviteRows(bookings, [])
    expect(oneBookingPerEmail(rows, new Set(['1', '2', '3', '4']))).toEqual([
      '1',
      '3',
    ])
  })
})

describe('chunk', () => {
  it('splits into batches', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })
})
