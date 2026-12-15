/** One press of "เปลี่ยนโต๊ะ" in the back office (table booking_table_changes). */
export type TableChange = {
  id: string
  booking_id: string
  event_id: string
  old_codes: string[]
  new_codes: string[]
  /** a table given up and another taken in the same change */
  moved: number
  /** tables taken beyond the ones given up */
  added: number
  /** tables given up beyond the ones taken */
  removed: number
  old_total: number | null
  new_total: number | null
  note: string | null
  changed_by_email: string | null
  changed_at: string
}

export type ChangeCounts = {
  /** how many times tables were changed */
  times: number
  moved: number
  added: number
  removed: number
}

export const NO_CHANGES: ChangeCounts = {
  times: 0,
  moved: 0,
  added: 0,
  removed: 0,
}

export function sumChanges(list: Iterable<TableChange>): ChangeCounts {
  const c = { ...NO_CHANGES }
  for (const x of list) {
    c.times++
    c.moved += x.moved
    c.added += x.added
    c.removed += x.removed
  }
  return c
}

/** Per booking, in the order the bookings first appear. */
export function changesByBooking(
  list: TableChange[]
): Map<string, TableChange[]> {
  const m = new Map<string, TableChange[]>()
  for (const x of list) {
    const l = m.get(x.booking_id)
    if (l) l.push(x)
    else m.set(x.booking_id, [x])
  }
  return m
}

/** 'ย้าย 2 · เพิ่ม 1' (only the parts that happened); '' when nothing did */
export function countsText(c: Omit<ChangeCounts, 'times'>): string {
  return [
    c.moved && `ย้าย ${c.moved}`,
    c.added && `เพิ่ม ${c.added}`,
    c.removed && `ลด ${c.removed}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * The history table may not exist yet (its SQL not run): show no history
 * rather than breaking the page.
 */
export function missingTable(err: { code?: string; message: string }) {
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /booking_table_changes/.test(err.message)
  )
}
