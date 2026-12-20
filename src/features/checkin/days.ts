// Days of an event for check-in (Army 2026-12-21): shops check in separately each day,
// days are Bangkok calendar dates from the event's start to its end, plus a 'trial' day for trying
// the system out that never mixes with real days.

export const TRIAL = 'trial'
export type DayKey = string

const TZ = 'Asia/Bangkok'
const keyFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** '2026-12-19' (Bangkok date) */
export const dayKeyOf = (d: Date | string) =>
  keyFmt.format(typeof d === 'string' ? new Date(d) : d)

const todayKey = (now = new Date()) => dayKeyOf(now)

/** Every Bangkok date from starts_at to ends_at (at most 14); one day when only one is set. */
export function eventDays(
  startsAt: string | null,
  endsAt: string | null
): DayKey[] {
  const first = startsAt ?? endsAt
  if (!first) return []
  const start = dayKeyOf(first)
  const end = dayKeyOf(endsAt ?? first)
  const days: DayKey[] = []
  // walk calendar dates in UTC so no time zone shift can skip or repeat a day
  const d = new Date(`${start}T00:00:00Z`)
  while (days.length < 14) {
    const k = d.toISOString().slice(0, 10)
    if (k > end) break
    days.push(k)
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return days.length ? days : [start]
}

/** Today when the event runs today, else the trial day. */
export const defaultDay = (days: DayKey[], now = new Date()): DayKey => {
  const t = todayKey(now)
  return days.includes(t) ? t : TRIAL
}

const labelFmt = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})
const shortFmt = new Intl.DateTimeFormat('th-TH', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
})

/** 'ส. 19 ธ.ค.' / 'ทดลอง' */
export const dayLabel = (k: DayKey) =>
  k === TRIAL ? 'ทดลอง' : labelFmt.format(new Date(`${k}T00:00:00Z`))

/** '19 ธ.ค.' / 'ทดลอง' */
export const dayShort = (k: DayKey) =>
  k === TRIAL ? 'ทดลอง' : shortFmt.format(new Date(`${k}T00:00:00Z`))

const timeFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** '10:53' (Bangkok) */
export const timeOf = (iso: string) => timeFmt.format(new Date(iso))
