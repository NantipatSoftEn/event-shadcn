import { describe, expect, it } from 'vitest'
import {
  changesByBooking,
  countsText,
  missingTable,
  sumChanges,
  type TableChange,
} from './changes'

const ch = (p: Partial<TableChange>): TableChange => ({
  id: crypto.randomUUID(),
  booking_id: 'b1',
  event_id: 'e1',
  old_codes: [],
  new_codes: [],
  moved: 0,
  added: 0,
  removed: 0,
  old_total: null,
  new_total: null,
  note: null,
  changed_by_email: null,
  changed_at: '2026-12-15T00:00:00Z',
  ...p,
})

describe('sumChanges', () => {
  it('adds up every change', () => {
    expect(
      sumChanges([ch({ moved: 2, added: 1 }), ch({ moved: 1, removed: 2 })])
    ).toEqual({ times: 2, moved: 3, added: 1, removed: 2 })
  })
  it('is zero for none', () => {
    expect(sumChanges([])).toEqual({
      times: 0,
      moved: 0,
      added: 0,
      removed: 0,
    })
  })
})

describe('changesByBooking', () => {
  it('groups by booking', () => {
    const m = changesByBooking([
      ch({ booking_id: 'a' }),
      ch({ booking_id: 'b' }),
      ch({ booking_id: 'a' }),
    ])
    expect([...m.keys()]).toEqual(['a', 'b'])
    expect(m.get('a')).toHaveLength(2)
  })
})

describe('countsText', () => {
  it('names only what happened', () => {
    expect(countsText({ moved: 2, added: 1, removed: 0 })).toBe(
      'ย้าย 2 · เพิ่ม 1'
    )
    expect(countsText({ moved: 0, added: 0, removed: 3 })).toBe('ลด 3')
    expect(countsText({ moved: 0, added: 0, removed: 0 })).toBe('')
  })
})

describe('missingTable', () => {
  it('spots a table that is not there yet', () => {
    expect(missingTable({ code: 'PGRST205', message: 'x' })).toBe(true)
    expect(
      missingTable({
        message: 'relation "public.booking_table_changes" does not exist',
      })
    ).toBe(true)
    expect(missingTable({ code: '42501', message: 'denied' })).toBe(false)
  })
})
