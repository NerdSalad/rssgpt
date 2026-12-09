/**
 * The site's own analytics and the Meta Pixel, both behind the visitor's consent.
 *
 * track(name, params) sends one event to our backend (POST /analytics/event),
 * which keeps it for the analytics dashboard. For the few events that are
 * conversions (page view, sign-up, lead, donation intent) and only with
 * advertising consent, the browser's Meta Pixel fires the same event with the
 * same eventID, and the backend sends it again through the Conversions API:
 * Meta matches the two by that id and counts it once.
 *
 * What leaves the page: the event's name and a few allowed fields, the page's
 * path, the referring site, the UTM tags, a random visitor id and session id.
 * Never form fields, post text, news content, names, emails or phones.
 */
import { getConsent, onConsent } from './consent.js'
import { getToken } from '../api/client.js'
import { capture as capturePostHog } from '../observability/posthog.js'

const BASE = import.meta.env.VITE_API_BASE || '/api/v1'
const OFF = import.meta.env.VITE_API_MOCK === 'true'
const ANON_KEY = 'rssgpt.anon'
const SESSION_KEY = 'rssgpt.session'
const UTM_KEY = 'rssgpt.utm'
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
// Our event names and the Meta standard event each maps to (the backend keeps the same map).
export const META_EVENTS = { page_view: 'PageView', sign_up: 'CompleteRegistration', lead: 'Lead', donate_intent: 'Donate' }

const rid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`)

function stored(store, key, make) {
  try {
    let v = store.getItem(key)
    if (!v) { v = make(); store.setItem(key, v) }
    return v
  } catch {
    return make()
  }
}

const anonId = () => stored(localStorage, ANON_KEY, rid)
const sessionId = () => stored(sessionStorage, SESSION_KEY, rid)

/** The UTM tags of the visit that brought this visitor here this session (first touch). */
function utm() {
  try {
    const params = new URLSearchParams(window.location.search)
    const now = Object.fromEntries(UTM_KEYS.map((k) => [k, (params.get(k) || '').slice(0, 80)]).filter(([, v]) => v))
    if (Object.keys(now).length) sessionStorage.setItem(UTM_KEY, JSON.stringify(now))
    return JSON.parse(sessionStorage.getItem(UTM_KEY) || '{}')
  } catch {
    return {}
  }
}

const cookie = (name) => (document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`)) || [])[1] || ''

/** Meta's click id from an ad link, as the _fbc cookie would hold it. */
function fbc() {
  const c = cookie('_fbc')
  if (c) return decodeURIComponent(c)
  const id = new URLSearchParams(window.location.search).get('fbclid')
  return id ? `fb.1.${Date.now()}.${id}` : ''
}

// ── The Meta Pixel ───────────────────────────────────────────────────────────

let pixelLoad = null

async function pixelConfig() {
  try {
    const r = await fetch(`${BASE}/analytics/public-config`, { credentials: 'omit' })
    return r.ok ? r.json() : { meta_enabled: false }
  } catch {
    return { meta_enabled: false }
  }
}

async function loadPixel() {
  const cfg = await pixelConfig()
  if (!cfg.meta_enabled || !/^\d{5,20}$/.test(cfg.pixel_id || '') || !getConsent().ads) return false
  /* eslint-disable */
  !function (f, b, e, v, n, t, s) {
    if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }
    if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0
    t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s)
  }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js')
  /* eslint-enable */
  window.fbq('consent', 'grant')
  window.fbq('init', cfg.pixel_id)
  return true
}

/**
 * Loads Meta's script once, after advertising consent, when an admin has switched Meta on.
 * Every caller waits on the same load, so an event sent while it loads is not lost.
 */
export function ensurePixel() {
  if (OFF || !getConsent().ads) return Promise.resolve(false)
  if (!pixelLoad) {
    pixelLoad = loadPixel().catch(() => false).then((ok) => {
      if (!ok) pixelLoad = null // Meta off or not set up: ask again on a later event
      return ok
    })
  }
  return pixelLoad
}

onConsent((c) => {
  if (c.ads) ensurePixel()
  else if (window.fbq) window.fbq('consent', 'revoke')
})

// ── Sending ──────────────────────────────────────────────────────────────────

/**
 * One event. Does nothing without analytics consent. Never throws and never waits:
 * the page is never slowed or broken by it.
 */
export function track(name, params = {}) {
  if (OFF) return
  const consent = getConsent()
  if (!consent.analytics) return
  capturePostHog(name, params)
  try {
    const eventId = rid()
    const body = JSON.stringify({
      name,
      event_id: eventId,
      anon_id: anonId(),
      session_id: sessionId(),
      path: window.location.pathname,
      page_url: window.location.origin + window.location.pathname,
      referrer: document.referrer || '',
      utm: utm(),
      lang: document.documentElement.lang || navigator.language || '',
      params,
      consent: { analytics: true, ads: consent.ads },
      fbp: consent.ads ? decodeURIComponent(cookie('_fbp')) : '',
      fbc: consent.ads ? fbc() : '',
    })
    const token = getToken()
    const url = `${BASE}/analytics/event`
    if (token) {
      // Signed in: the account's own events (its privacy page lists them) need the token.
      fetch(url, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain', Authorization: `Bearer ${token}` } }).catch(() => {})
    } else if (!(navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' })))) {
      fetch(url, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {})
    }
    const meta = META_EVENTS[name]
    if (meta && consent.ads) {
      ensurePixel().then((ok) => {
        if (ok && window.fbq) window.fbq('track', meta, {}, { eventID: eventId })
      })
    }
  } catch {
    /* analytics never breaks the page */
  }
}

// ── Sessions: when one starts, and how long the page was in front ────────────

let engagedMs = 0
let shownAt = 0
let started = false

function flush() {
  if (shownAt) { engagedMs += Date.now() - shownAt; shownAt = 0 }
}

export function startSessionTracking() {
  if (OFF || started) return
  started = true
  const begin = () => {
    try {
      if (sessionStorage.getItem('rssgpt.session.started')) return
      sessionStorage.setItem('rssgpt.session.started', '1')
    } catch { /* once per page load */ }
    track('session_start')
  }
  if (getConsent().analytics) begin()
  onConsent((c) => { if (c.analytics) begin() })
  shownAt = document.visibilityState === 'visible' ? Date.now() : 0
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') shownAt = Date.now()
    else {
      flush()
      // The time in front so far: the dashboard keeps the latest figure of each session.
      if (engagedMs >= 1000) track('session_end', { seconds: Math.round(engagedMs / 1000) })
    }
  })
}

/** After an API call succeeds: sign-up, login, narratives, leads. Called by api/client.js. */
export function trackApi(method, path, data) {
  if (method !== 'POST') return
  if (['/auth/otp/verify', '/auth/login', '/auth/google', '/auth/guest'].includes(path)) {
    const user = data?.user
    if (!user || user.is_guest) return
    const created = Date.parse(user.created_at || '')
    const method = path === '/auth/google' ? 'google' : path === '/auth/login' ? 'password' : 'otp'
    // RSS-GPT returns no "new account" flag: one made in the last two minutes is a sign-up.
    track(Number.isFinite(created) && Date.now() - created < 120_000 ? 'sign_up' : 'login', { method })
    return
  }
  if (path === '/posts/generate') return track('narrative_generate')
  const action = /^\/posts\/[^/]+\/(regenerate|translate)$/.exec(path)?.[1]
  if (action) return track('narrative_refine', { action })
}
