import { describe, expect, it } from 'vitest'
import { type ZipPayment, folderName, safeName, zipEntries } from './entries'

const p = (x: Partial<ZipPayment> & { id: string }): ZipPayment => ({
  booking_id: 'b1',
  kind: 'slip',
  amount: 1000,
  created_at: '2026-12-10T03:00:00Z',
  voids_id: null,
  image_path: null,
  slip_path: null,
  ...x,
})

describe('slip zip entries', () => {
  const bookings = [
    {
      id: 'b1',
      booking_no: 'MC261210-AB',
      shop_name: 'ร้าน/ขนม: ดี',
      customer_name: 'ก',
    },
    {
      id: 'b2',
      booking_no: 'MC261210-CD',
      shop_name: null,
      customer_name: 'สมชาย',
    },
  ]

  it('cleans names', () => {
    expect(safeName(' a/b:c. ')).toBe('a b c')
    expect(safeName('   ')).toBe('ไม่มีชื่อ')
    expect(folderName(bookings[1])).toBe('สมชาย (MC261210-CD)')
  })

  it('one folder per shop with counted slips and refund slips only', () => {
    const out = zipEntries(bookings, [
      p({ id: '1', slip_path: 'x/1.JPG', amount: 2000 }),
      p({ id: '2', kind: 'cash', created_at: '2026-12-11T00:00:00Z' }),
      p({ id: '3', slip_path: 'x/3.png', created_at: '2026-12-12T00:00:00Z' }),
      p({ id: '4', kind: 'void', voids_id: '3' }),
      p({
        id: '5',
        kind: 'refund',
        amount: 500,
        image_path: 'x/r.png',
        created_at: '2026-12-13T18:00:00Z',
      }),
      p({ id: '6', kind: 'refund', amount: 100 }),
      p({ id: '7', booking_id: 'b2', slip_path: 'y/7.jpeg' }),
    ])
    expect(out).toEqual([
      {
        path: 'ร้าน ขนม ดี (MC261210-AB)/01 สลิป 2,000 บาท 2026-12-10.jpg',
        storagePath: 'x/1.JPG',
      },
      {
        path: 'สมชาย (MC261210-CD)/01 สลิป 1,000 บาท 2026-12-10.jpeg',
        storagePath: 'y/7.jpeg',
      },
      {
        path: 'ร้าน ขนม ดี (MC261210-AB)/02 คืนเงิน 500 บาท 2026-12-14.png',
        storagePath: 'x/r.png',
      },
    ])
  })
})
