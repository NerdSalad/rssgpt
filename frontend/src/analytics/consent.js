/**
 * The visitor's tracking choice, kept on this device:
 *   analytics - this site's own usage numbers (our dashboard; never shared)
 *   ads       - Meta Pixel and Conversions API (a few conversion events to Meta)
 * Nothing is tracked before a choice is made. Changing it takes effect at once.
 */
const KEY = 'rssgpt.consent'
const EVENT = 'rssgpt:consent'

export function getConsent() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (v && typeof v === 'object') return { analytics: Boolean(v.analytics), ads: Boolean(v.ads), decided: true }
  } catch {
    /* storage blocked: no choice, nothing tracked */
  }
  return { analytics: false, ads: false, decided: false }
}

export function setConsent({ analytics, ads }) {
  const value = { analytics: Boolean(analytics), ads: Boolean(analytics && ads), at: new Date().toISOString() }
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    /* kept for this page only */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: value }))
}

export function onConsent(fn) {
  const h = () => fn(getConsent())
  window.addEventListener(EVENT, h)
  return () => window.removeEventListener(EVENT, h)
}
