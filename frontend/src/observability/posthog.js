const projectToken = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN?.trim()
const host = import.meta.env.VITE_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com'
const enabled = Boolean(projectToken) && import.meta.env.VITE_API_MOCK !== 'true'
const sessionKey = 'rssgpt.posthog.session'

const pages = new Set([
  '/', '/login', '/signup', '/start', '/donate', '/join', '/contact',
  '/write', '/posts', '/settings', '/welcome',
])

const postEvents = new Map([
  ['/auth/otp/send', 'otp_requested'],
  ['/auth/otp/verify', 'otp_verified'],
  ['/auth/login', 'password_signed_in'],
  ['/auth/google', 'google_signed_in'],
  ['/auth/guest', 'guest_session_started'],
  ['/posts/generate', 'draft_generated'],
])

const draftActions = new Map([
  ['regenerate', 'draft_refined'],
  ['translate', 'draft_translated'],
])

let sessionId

function getSessionId() {
  if (sessionId) return sessionId
  try {
    sessionId = sessionStorage.getItem(sessionKey)
  } catch {
    // Keep the identifier in memory if storage is unavailable.
  }
  if (sessionId) return sessionId

  sessionId = crypto.randomUUID()
  try {
    sessionStorage.setItem(sessionKey, sessionId)
  } catch {
    // The in-memory identifier is enough for this page.
  }
  return sessionId
}

function capture(event, properties = {}) {
  try {
    const endpoint = new URL('/i/v0/e/', host)
    if (endpoint.protocol !== 'https:') return

    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      body: JSON.stringify({
        api_key: projectToken,
        event,
        distinct_id: getSessionId(),
        properties: {
          ...properties,
          $process_person_profile: false,
          $geoip_disable: true,
        },
      }),
    }).catch(() => {})
  } catch {
    // Analytics is best effort. The page and API calls can continue.
  }
}

export function capturePageview(pathname) {
  if (!enabled) return
  const path = pathname.replace(/\/+$/, '') || '/'
  if (!pages.has(path)) return
  capture('$pageview', { $pathname: path, $current_url: window.location.origin + path })
}

export function captureApiSuccess(method, path) {
  if (!enabled || method !== 'POST') return
  const action = /^\/posts\/[^/]+\/(regenerate|translate)$/.exec(path)?.[1]
  const event = postEvents.get(path) || draftActions.get(action)
  if (event) capture(event)
}
