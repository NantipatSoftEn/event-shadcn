// Customer email languages: same codes as bookings.locale and the site (src/lib/i18n/locales.ts).
// Pure: no Deno or network, so it can be unit tested.

export const LANGS = ['th', 'en', 'zh-Hant'] as const
export type Lang = (typeof LANGS)[number]

/** null, old bookings or unknown codes -> Thai. */
export const toLang = (v: unknown): Lang =>
  typeof v === 'string' && (LANGS as readonly string[]).includes(v)
    ? (v as Lang)
    : 'th'

/** <html lang>: Traditional Chinese as zh-Hant. */
export const htmlLang = (l: Lang) => l

const TZ = 'Asia/Bangkok'

/** "1,400 บาท" (Thai) / "฿1,400" (English, Chinese); two decimals only when there are satang. */
export function moneyIn(l: Lang, n: number, opts: { satang?: boolean } = {}) {
  const v = Number(n) || 0
  const hasSatang = opts.satang && Math.round(v * 100) % 100 !== 0
  const digits = v.toLocaleString('th-TH', {
    minimumFractionDigits: hasSatang ? 2 : 0,
    maximumFractionDigits: 2,
  })
  return l === 'th' ? `${digits} บาท` : `฿${digits}`
}

const dateTimeFmt: Record<Lang, Intl.DateTimeFormat> = {
  th: new Intl.DateTimeFormat('th-TH', {
    timeZone: TZ,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }),
  en: new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }),
  'zh-Hant': new Intl.DateTimeFormat('zh-Hant-TW', {
    timeZone: TZ,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }),
}

/** Due dates and hold times in Bangkok time: "15 ธันวาคม 2569 17:00 น." / "15 December 2026 at 17:00". */
export function dateTimeIn(l: Lang, iso: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const s = dateTimeFmt[l].format(d)
  return l === 'th' ? `${s} น.` : s
}

/** Fill {name} placeholders. */
export const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
