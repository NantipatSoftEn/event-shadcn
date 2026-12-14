import { addDays, bkkDay } from '@/features/visitor-stats/range'

/** 'YYYY-MM' of a Thai day */
export const monthOf = (day: string) => day.slice(0, 7)

/** First day of the month, and the first day of the next month. */
export function monthBounds(month: string) {
  const [y, m] = month.split('-').map(Number)
  const next =
    m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
  return { first: `${month}-01`, next: `${next}-01` }
}

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number)
  const i = y * 12 + (m - 1) + by
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`
}

/**
 * Weeks of the month, Sunday first; days outside the month are null.
 */
export function monthGrid(month: string): (string | null)[][] {
  const { first, next } = monthBounds(month)
  const lead = new Date(`${first}T00:00:00Z`).getUTCDay()
  const cells: (string | null)[] = Array(lead).fill(null)
  for (let d = first; d < next; d = addDays(d, 1)) cells.push(d)
  while (cells.length % 7) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** Group rows by the Thai day of one of their timestamps. */
export function byDay<T>(rows: T[], at: (r: T) => string) {
  const m = new Map<string, T[]>()
  for (const r of rows) {
    const d = bkkDay(new Date(at(r)))
    const list = m.get(d)
    if (list) list.push(r)
    else m.set(d, [r])
  }
  return m
}
