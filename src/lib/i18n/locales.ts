// Languages of the customer pages (booking, pay) and customer emails. The back office stays Thai.
// Same codes as the bookings.locale column (supabase/migrations/20261208010000_booking_locale.sql).

export const LOCALES = ['th', 'en', 'zh-Hant'] as const
export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'th'

/** Short labels for the language switch and back-office badges. */
export const LOCALE_SHORT: Record<Locale, string> = {
  th: 'TH',
  en: 'EN',
  'zh-Hant': '繁中',
}

/** Each language named in itself, for menus. */
export const LOCALE_NAME: Record<Locale, string> = {
  th: 'ไทย',
  en: 'English',
  'zh-Hant': '繁體中文',
}

/** Thai names, for the back office. */
export const LOCALE_NAME_TH: Record<Locale, string> = {
  th: 'ไทย',
  en: 'อังกฤษ',
  'zh-Hant': 'จีน (ตัวเต็ม)',
}

export const isLocale = (v: unknown): v is Locale =>
  typeof v === 'string' && (LOCALES as readonly string[]).includes(v)

/** Anything else (null, old bookings, unknown codes) means Thai. */
export const toLocale = (v: unknown): Locale =>
  isLocale(v) ? v : DEFAULT_LOCALE

/**
 * First visit: the browser's language. Any Chinese -> Traditional Chinese, English -> English,
 * anything else -> Thai. Thai wins when it comes before the others in the list.
 */
export function detectLocale(languages: readonly string[]): Locale {
  for (const raw of languages) {
    const l = raw.toLowerCase()
    if (l.startsWith('th')) return 'th'
    if (l.startsWith('zh')) return 'zh-Hant'
    if (l.startsWith('en')) return 'en'
  }
  return DEFAULT_LOCALE
}

/** Where the customer's choice is kept on this device. */
export const LOCALE_STORAGE_KEY = 'mayucard.locale'
