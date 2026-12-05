const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Checks an email typed by an admin. Blank clears it (null);
 * otherwise it must look like name@domain.tld.
 */
export function parseEmailInput(
  raw: string
): { ok: true; email: string | null } | { ok: false; error: string } {
  const email = raw.trim()
  if (!email) return { ok: true, email: null }
  if (!EMAIL_RE.test(email))
    return { ok: false, error: 'รูปแบบอีเมลไม่ถูกต้อง' }
  return { ok: true, email }
}
