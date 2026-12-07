import { type T, tTh } from '@/lib/i18n/translate'

export const LOGO_MIN = 500

/** Logos show on the table in the plan: big enough, and not a long banner. */
export async function checkLogo(f: File, t: T = tTh) {
  const bmp = await createImageBitmap(f).catch(() => null)
  if (!bmp) return t('logo.unreadable')
  const { width: w, height: h } = bmp
  bmp.close()
  if (Math.min(w, h) < LOGO_MIN) return t('logo.small', { w, h, min: LOGO_MIN })
  if (Math.max(w, h) / Math.min(w, h) > 2) return t('logo.long', { w, h })
  return null
}
