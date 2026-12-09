import { supabase } from '@/lib/supabase'

/**
 * Signed URLs that stay the same between page loads.
 *
 * A new signed URL has a new token, so the browser and the CDN treat it as a
 * new file and download the image again. Here each URL is signed for a week and
 * kept in localStorage, so the same image keeps the same URL and comes from
 * the browser cache (or the CDN) instead of Storage.
 */

const TTL_S = 7 * 24 * 60 * 60
/** re-sign when less than this is left */
const MIN_LEFT_MS = 24 * 60 * 60 * 1000

type Entry = { url: string; exp: number }
type Store = Record<string, Entry>

const keyOf = (bucket: string) => `signed-urls:${bucket}`

function load(bucket: string): Store {
  try {
    return JSON.parse(localStorage.getItem(keyOf(bucket)) ?? '{}') as Store
  } catch {
    return {}
  }
}

function save(bucket: string, store: Store) {
  const now = Date.now()
  const live = Object.fromEntries(
    Object.entries(store).filter(([, e]) => e.exp > now)
  )
  try {
    localStorage.setItem(keyOf(bucket), JSON.stringify(live))
  } catch {
    // storage full or blocked: URLs still work, just not reused
  }
}

/** Signed URLs by path; only paths without a fresh cached URL are signed. */
export async function signedUrls(
  bucket: string,
  paths: string[]
): Promise<Map<string, string>> {
  const store = load(bucket)
  const now = Date.now()
  const unique = [...new Set(paths)]
  const missing = unique.filter((p) => !(store[p]?.exp - now > MIN_LEFT_MS))
  if (missing.length) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrls(missing, TTL_S)
    if (error && !unique.some((p) => store[p])) throw new Error(error.message)
    for (const d of data ?? [])
      if (d.path && d.signedUrl)
        store[d.path] = { url: d.signedUrl, exp: now + TTL_S * 1000 }
    save(bucket, store)
  }
  return new Map(
    unique.filter((p) => store[p]).map((p) => [p, store[p].url] as const)
  )
}
