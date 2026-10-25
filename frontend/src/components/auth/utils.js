// Helpers shared by the log-in and sign-up components.

export const isValidPhone = (v) => /^[6-9]\d{9}$/.test(v)
export const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())

/** "+91 98765 43210" for display. */
export const formatContact = (method, value) =>
  method === 'phone' ? `+91 ${value.slice(0, 5)} ${value.slice(5)}`.trim() : value

/** User-facing text for an API error: a connection message, or a generic fallback. */
/** Seconds the server says to wait before another code (429 resend_too_soon). */
export const retryAfter = (err) => Number(err?.data?.detail?.retry_after) || 0

/**
 * Message for a failed send/verify, plus where to steer the user:
 * `steer` is 'signup' (no account yet) or 'login' (account exists) or null.
 */
export function authError(t, err) {
  switch (err?.code) {
    case 'no_account':
      return { text: t('auth.steer.noAccount'), steer: 'signup' }
    case 'account_exists':
      return { text: t('auth.steer.accountExists'), steer: 'login' }
    case 'resend_too_soon':
      return { text: t('auth.steer.waitResend', { s: retryAfter(err) || 30 }), steer: null }
    case 'otp_expired':
      return { text: t('auth.steer.expired'), steer: null }
    case 'otp_locked':
      return { text: t('auth.steer.locked'), steer: null }
    case 'google_off':
      return { text: t('auth.steer.googleOff'), steer: null }
    default:
      return { text: errorText(t, err), steer: null }
  }
}

export function errorText(t, err) {
  if (err?.code === 'network') return t('common.errors.network')
  if (err?.code && t(`common.errors.${err.code}`, { defaultValue: '' })) return t(`common.errors.${err.code}`)
  return t('common.errors.generic')
}

/** "YYYY-MM-DD" if all three parts make a real past date; '' if all empty; null if invalid. */
export function buildDob(d, m, y) {
  if (!d && !m && !y) return ''
  const day = Number(d)
  const month = Number(m)
  const year = Number(y)
  if (!day || !month || !year || String(y).length !== 4) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  const ok = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  if (!ok || year < 1900 || date > new Date()) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
