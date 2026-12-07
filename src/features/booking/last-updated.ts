import { type T, tTh } from '@/lib/i18n/translate'

/** "เมื่อสักครู่" / "เมื่อ 12 วินาทีที่แล้ว" / "เมื่อ 5 นาทีที่แล้ว" / "เมื่อ 2 ชั่วโมงที่แล้ว" */
export function agoText(at: number, now: number, t: T = tTh) {
  const s = Math.max(0, Math.floor((now - at) / 1000))
  if (s < 5) return t('ago.now')
  if (s < 60) return t('ago.sec', { n: s })
  const m = Math.floor(s / 60)
  if (m < 60) return t('ago.min', { n: m })
  return t('ago.hour', { n: Math.floor(m / 60) })
}
