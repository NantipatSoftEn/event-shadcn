/**
 * Date ranges for the visitor stats page, always in Thai time (UTC+7, no DST),
 * whatever the admin's computer clock zone is.
 */

const BKK_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export type Preset = 'today' | '7d' | '30d' | 'custom'

/** 'YYYY-MM-DD' of the Thai calendar day that instant falls in. */
export function bkkDay(at: Date): string {
  return new Date(at.getTime() + BKK_OFFSET_MS).toISOString().slice(0, 10)
}

/** Add whole days to a 'YYYY-MM-DD'. */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS)
    .toISOString()
    .slice(0, 10)
}

/** Start of a Thai day as an ISO instant. */
export function bkkStart(day: string): string {
  return `${day}T00:00:00+07:00`
}

/** Number of days from `from` to `to`, both included. */
export function daysIn(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1
}

export type Range = { from: string; to: string }

/** Days (inclusive) a preset covers, ending today. */
export function presetRange(
  preset: Exclude<Preset, 'custom'>,
  now = new Date()
): Range {
  const today = bkkDay(now)
  const back = preset === 'today' ? 0 : preset === '7d' ? 6 : 29
  return { from: addDays(today, -back), to: today }
}

/** Query args: [from, to) instants and the bar size (hourly for 1–2 days). */
export function queryArgs({ from, to }: Range) {
  return {
    p_from: bkkStart(from),
    p_to: bkkStart(addDays(to, 1)),
    p_bucket: daysIn(from, to) <= 2 ? ('hour' as const) : ('day' as const),
  }
}

/** A Date for the calendar widget showing this Thai day (local midnight). */
export function dayToLocalDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** The calendar widget's local date back to 'YYYY-MM-DD'. */
export function localDateToDay(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
