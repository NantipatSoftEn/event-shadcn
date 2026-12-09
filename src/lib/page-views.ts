import { supabase } from '@/lib/supabase'

/**
 * Visitor counting for the customer pages (back office "สถิติผู้เข้าชม").
 * Each page open sends one row: which page, which event, and a random id this
 * browser keeps in localStorage (so "unique visitors" = unique browsers).
 * No IP or personal data. Admins are skipped by the database.
 */

const VISITOR_KEY = 'mc-visitor-id'

export type TrackedPage = { page: 'home' | 'book' | 'pay'; key: string | null }

/** Which customer page a path is, or null for pages that are not counted. */
export function pageOfPath(pathname: string): TrackedPage | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/' || path === '/book') return { page: 'home', key: null }
  const book = /^\/book\/([^/]+)$/.exec(path)
  if (book) return { page: 'book', key: decodeURIComponent(book[1]) }
  if (path === '/pay') return { page: 'pay', key: null }
  const pay = /^\/pay\/([^/]+)$/.exec(path)
  if (pay) return { page: 'pay', key: decodeURIComponent(pay[1]) }
  return null
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function randomUuid(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }
  // very old browsers: good enough for counting
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

/** This browser's random visitor id, made on first visit. */
export function visitorId(): string {
  try {
    const saved = localStorage.getItem(VISITOR_KEY)
    if (saved && UUID_RE.test(saved)) return saved
    const id = randomUuid()
    localStorage.setItem(VISITOR_KEY, id)
    return id
  } catch {
    // storage blocked: count the view with a one-off id
    return randomUuid()
  }
}

let lastSent: { path: string; at: number } | null = null

/** Count one open of this path, if it is a customer page. Never throws. */
export function trackPageView(pathname: string) {
  const tracked = pageOfPath(pathname)
  if (!tracked) return
  if (typeof navigator !== 'undefined' && navigator.webdriver) return
  // the same path twice within a moment is one open (React StrictMode, redirects)
  const now = Date.now()
  if (lastSent && lastSent.path === pathname && now - lastSent.at < 2000) return
  lastSent = { path: pathname, at: now }
  void supabase
    .rpc('track_page_view', {
      p_page: tracked.page,
      p_key: tracked.key,
      p_visitor: visitorId(),
    })
    .then(({ error }) => {
      // eslint-disable-next-line no-console
      if (error && import.meta.env.DEV) console.warn('track_page_view', error)
    })
}
