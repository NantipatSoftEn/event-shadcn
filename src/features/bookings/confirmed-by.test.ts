import { describe, expect, it } from 'vitest'
import { confirmedBy } from './confirmed-by'

describe('confirmedBy', () => {
  it('is null while not confirmed', () => {
    expect(
      confirmedBy({
        status: 'partially_paid',
        confirmed_via: null,
        confirmed_by_email: null,
      })
    ).toBeNull()
  })

  it('marks Slip2Go and free as automatic', () => {
    const s = confirmedBy({
      status: 'confirmed',
      confirmed_via: 'slip2go',
      confirmed_by_email: null,
    })
    expect(s?.auto).toBe(true)
    expect(s?.label).toContain('อัตโนมัติ')
    expect(
      confirmedBy({
        status: 'confirmed',
        confirmed_via: 'free',
        confirmed_by_email: null,
      })?.auto
    ).toBe(true)
  })

  it('names the admin', () => {
    const a = confirmedBy({
      status: 'confirmed',
      confirmed_via: 'admin',
      confirmed_by_email: 'army@example.com',
    })
    expect(a?.auto).toBe(false)
    expect(a?.label).toBe('ยืนยันโดย army@example.com')
    expect(a?.short).toBe('โดย army')
  })

  it('says unknown for old bookings', () => {
    expect(
      confirmedBy({
        status: 'confirmed',
        confirmed_via: null,
        confirmed_by_email: null,
      })?.label
    ).toContain('ไม่ทราบ')
  })
})
