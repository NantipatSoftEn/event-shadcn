/** "เมื่อสักครู่" / "เมื่อ 12 วินาทีที่แล้ว" / "เมื่อ 5 นาทีที่แล้ว" / "เมื่อ 2 ชั่วโมงที่แล้ว" */
export function agoText(at: number, now: number) {
  const s = Math.max(0, Math.floor((now - at) / 1000))
  if (s < 5) return 'เมื่อสักครู่'
  if (s < 60) return `เมื่อ ${s} วินาทีที่แล้ว`
  const m = Math.floor(s / 60)
  if (m < 60) return `เมื่อ ${m} นาทีที่แล้ว`
  return `เมื่อ ${Math.floor(m / 60)} ชั่วโมงที่แล้ว`
}
