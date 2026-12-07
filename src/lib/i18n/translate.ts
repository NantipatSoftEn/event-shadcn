// Pure translation and formatting for the customer pages: no React, so it can be unit tested and
// used by helpers such as payment.ts. Components use useI18n() from ./index.tsx.
import { format } from 'date-fns'
import { enGB, th as thDate, zhTW } from 'date-fns/locale'
import type { Locale } from './locales'
import { en } from './messages/en'
import { type MessageKey, th } from './messages/th'
import { zhHant } from './messages/zh-Hant'

export type { MessageKey }

/** Every language must have every Thai key; English may add `<key>_one` for n = 1. */
export type Messages = Record<MessageKey, string> &
  Partial<Record<`${MessageKey}_one`, string>>

const DICTS: Record<Locale, Messages> = { th, en, 'zh-Hant': zhHant }

export type Vars = Record<string, string | number>

export function translate(locale: Locale, key: MessageKey, vars?: Vars) {
  const dict = DICTS[locale] ?? th
  const one =
    vars?.n === 1 ? dict[`${key}_one` as `${MessageKey}_one`] : undefined
  const text: string = one ?? dict[key] ?? th[key] ?? key
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (m, name: string) =>
    name in vars ? String(vars[name]) : m
  )
}

export type T = (key: MessageKey, vars?: Vars) => string

export const translator =
  (locale: Locale): T =>
  (key, vars) =>
    translate(locale, key, vars)

/** Thai, for code that runs outside the customer pages (back office, tests). */
export const tTh = translator('th')

// ---------------------------------------------------------------- numbers and money

/** 1,400 / 1,400.5: digits are the same in every language. */
export const num = (n: number) => Number(n).toLocaleString('th-TH')

/** "1,400 บาท" / "฿1,400" */
export const moneyIn = (locale: Locale, n: number) =>
  translate(locale, 'money', { n: num(n) })

// ---------------------------------------------------------------- dates

export type DateKind =
  /** hero: วันเสาร์ 19 ธันวาคม 2026 · 12:00 */
  | 'eventLong'
  /** event lists: 19 ธันวาคม 2026 */
  | 'date'
  /** due dates and hold times: 19 ธ.ค. 2026 18:00 น. */
  | 'dateTime'
  /** payment history: 19 ธ.ค. 2026 18:00 */
  | 'history'
  /** under the countdown: 19 ธ.ค. 2026 · 18:00 น. */
  | 'countdown'

const PATTERNS: Record<Locale, Record<DateKind, string>> = {
  th: {
    eventLong: 'EEEE d MMMM yyyy · HH:mm',
    date: 'd MMMM yyyy',
    dateTime: "d MMM yyyy HH:mm 'น.'",
    history: 'd MMM yyyy HH:mm',
    countdown: "d MMM yyyy · HH:mm 'น.'",
  },
  en: {
    eventLong: 'EEEE d MMMM yyyy · HH:mm',
    date: 'd MMMM yyyy',
    dateTime: 'd MMM yyyy, HH:mm',
    history: 'd MMM yyyy, HH:mm',
    countdown: 'd MMM yyyy · HH:mm',
  },
  'zh-Hant': {
    eventLong: 'yyyy年M月d日 EEEE · HH:mm',
    date: 'yyyy年M月d日',
    dateTime: 'yyyy年M月d日 HH:mm',
    history: 'yyyy年M月d日 HH:mm',
    countdown: 'yyyy年M月d日 · HH:mm',
  },
}

const DATE_LOCALES = { th: thDate, en: enGB, 'zh-Hant': zhTW }

export function formatDateIn(
  locale: Locale,
  value: string | number | Date,
  kind: DateKind
) {
  return format(new Date(value), PATTERNS[locale][kind], {
    locale: DATE_LOCALES[locale],
  })
}

// ---------------------------------------------------------------- server messages

/**
 * verify-slip and booking-lookup answer in Thai (admins read the same text in the back office).
 * Customers in other languages get the matching translation; unknown text stays as it is.
 */
const SERVER_TEXT: [RegExp, MessageKey, ((m: RegExpMatchArray) => Vars)?][] = [
  [/^ตรวจสลิปอัตโนมัติไม่ได้ ผู้จัดจะตรวจให้$/, 'slip.autoUnavailable'],
  [/^บัญชีผู้รับในสลิปไม่ใช่บัญชีของงาน$/, 'slip.wrongAccount'],
  [/^ชื่อผู้รับในสลิปไม่ใช่บัญชีของงาน$/, 'slip.wrongName'],
  [/^ยอดเงินในสลิปไม่ตรงกับยอดที่ต้องชำระ$/, 'slip.wrongAmount'],
  [
    /^ยอดในสลิป (\S+) บาท ไม่ตรงกับยอดที่ต้องชำระ (\S+) บาท$/,
    'slip.amountMismatch',
    (m) => ({ got: m[1], want: m[2] }),
  ],
  [/^อ่านยอดเงินในสลิปไม่ได้$/, 'slip.amountUnread'],
  [/^วันเวลาโอนในสลิปไม่ตรงเงื่อนไข$/, 'slip.wrongTime'],
  [/^สลิปนี้โอนก่อนเวลาที่ทำการจอง$/, 'slip.beforeBooking'],
  [/^ไม่พบรายการโอนนี้ในระบบธนาคาร/, 'slip.notFound'],
  [/^สลิปปลอมหรือไม่ถูกต้อง$/, 'slip.fake'],
  [/^สลิปนี้เคยถูกใช้ไปแล้ว$/, 'slip.used'],
  [/^อ่าน QR บนสลิปไม่ได้/, 'slip.qr'],
  [/^ไฟล์นี้ไม่ใช่รูปสลิปที่อ่านได้/, 'slip.notImage'],
  [/^สลิปจริง ยอดตรง แต่ระบบเทียบบัญชีผู้รับไม่ได้/, 'slip.manual'],
  [
    /^สลิปถูกต้อง นับยอด (\S+) บาท$/,
    'slip.okCounted',
    (m) => ({ amount: m[1] }),
  ],
  [/^สลิปถูกต้อง ยืนยันอัตโนมัติ$/, 'slip.okAuto'],
  [/^สลิปถูกต้อง แต่ยืนยันอัตโนมัติไม่ได้/, 'slip.okButManual'],
  [/^ตรวจสลิปอัตโนมัติไม่สำเร็จ/, 'slip.autoFailed'],
  [/^ไม่มีสลิปที่รอตรวจ$/, 'slip.noPending'],
  [/^กรอกเลขจองและเบอร์โทร$/, 'lk.fill'],
  [/^ลองผิดหลายครั้งเกินไป/, 'lk.tooMany'],
  [/^ค้นหาไม่ได้ในตอนนี้/, 'lk.failed'],
  [/^ไม่พบเลขจองนี้ หรือเบอร์โทรไม่ตรง$/, 'err.notFound'],
]

export function serverText(locale: Locale, msg: string | null | undefined) {
  const text = (msg ?? '').trim()
  if (locale === 'th' || !text) return text
  for (const [re, key, vars] of SERVER_TEXT) {
    const m = text.match(re)
    if (m) return translate(locale, key, vars?.(m))
  }
  return text
}

/** The database's English errors, for customers. */
const DB_ERRORS: [string, MessageKey][] = [
  ['no longer available', 'err.taken'],
  ['not open for booking', 'err.notOpen'],
  ['name and phone', 'err.namePhone'],
  ['booking not found', 'err.notFound'],
  ['hold has expired', 'err.holdExpired'],
  ['cannot take a slip', 'err.noSlip'],
  ['slip image is required', 'err.slipRequired'],
]

export function dbError(locale: Locale, msg: string) {
  const key = DB_ERRORS.find(([k]) => msg.includes(k))?.[1]
  return key ? translate(locale, key) : serverText(locale, msg)
}
