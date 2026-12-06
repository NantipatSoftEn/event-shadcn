/** Days, hours, minutes and seconds left until `target` (all 0 once it passed). */
export function splitRemaining(target: number, now: number) {
  const ms = Math.max(0, target - now)
  const s = Math.floor(ms / 1000)
  return {
    done: ms <= 0,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  }
}
