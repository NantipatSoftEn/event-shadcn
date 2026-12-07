import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_LOCALE,
  detectLocale,
  isLocale,
  type Locale,
  LOCALE_STORAGE_KEY,
} from './locales'
import {
  type DateKind,
  dbError,
  formatDateIn,
  moneyIn,
  num,
  serverText,
  translator,
  type T,
} from './translate'

export type I18n = {
  locale: Locale
  setLocale: (l: Locale) => void
  t: T
  /** "1,400 บาท" / "฿1,400" */
  money: (n: number) => string
  /** 1,400 */
  num: (n: number) => string
  date: (value: string | number | Date, kind: DateKind) => string
  /** verify-slip / booking-lookup Thai messages in the page language */
  server: (msg: string | null | undefined) => string
  /** database errors (English codes) in the page language */
  dbError: (msg: string) => string
}

function make(locale: Locale, setLocale: (l: Locale) => void): I18n {
  return {
    locale,
    setLocale,
    t: translator(locale),
    money: (n) => moneyIn(locale, n),
    num,
    date: (v, kind) => formatDateIn(locale, v, kind),
    server: (m) => serverText(locale, m),
    dbError: (m) => dbError(locale, m),
  }
}

// Outside a LocaleProvider (the back office) everything is Thai and cannot be switched.
const Ctx = createContext<I18n>(make(DEFAULT_LOCALE, () => {}))

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (isLocale(saved)) return saved
  } catch {
    // storage blocked: fall back to the browser language
  }
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE
  return detectLocale(
    navigator.languages?.length ? navigator.languages : [navigator.language]
  )
}

/** Wraps the customer pages (/, /book, /pay): picks, remembers and applies the language. */
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)

  useEffect(() => {
    document.documentElement.lang = locale
    return () => {
      document.documentElement.lang = DEFAULT_LOCALE
    }
  }, [locale])

  const value = useMemo(
    () =>
      make(locale, (l) => {
        setLocaleState(l)
        try {
          localStorage.setItem(LOCALE_STORAGE_KEY, l)
        } catch {
          // not remembered, but the page still switches
        }
      }),
    [locale]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useI18n = () => useContext(Ctx)
