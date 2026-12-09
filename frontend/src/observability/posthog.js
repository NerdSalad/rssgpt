/**
 * PostHog: how visitors move through the site, so we can see the bounce rate, the time on
 * each screen, the screen people leave from, where they click, and who comes back.
 *
 * Loaded only after the visitor allows usage analytics (analytics/consent.js), the same
 * choice that covers our own dashboard, and switched off again if they take it back.
 *
 * What is sent: one view per screen and one leave (with the time on it and how far it was
 * scrolled), clicks (where on the page and which element, never the element's text),
 * page-speed figures, and our named events (story_open, narrative_generate, image_download,
 * sign_up ...; analytics/tracker.js forwards them). Never form fields, post text, names,
 * emails or phones. No person profiles, no session recording.
 *
 * The write page is one address with several screens; each is reported as a page of its
 * own: /write (the feed), /write/story (one story and its narrative), /write/image.
 */
import { getConsent, onConsent } from '../analytics/consent.js'
import { getToken } from '../api/client.js'

const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN?.trim()
const host = import.meta.env.VITE_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com'
const enabled = Boolean(token) && import.meta.env.VITE_API_MOCK !== 'true'

// Our own events that PostHog records by itself (views, sessions and their length).
const NOT_FORWARDED = new Set(['page_view', 'session_start', 'session_end'])

let ph = null
let loading = null
let started = false
let overlay = '' // a screen drawn over the story's address: 'image'
let lastScreen = '' // the screen of the last view sent
let sentKey = ''

/** The page a screen is reported as. */
export function screenOf(pathname = window.location.pathname, search = window.location.search) {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path !== '/write') return path
  if (!new URLSearchParams(search).get('story')) return '/write'
  return overlay === 'image' ? '/write/image' : '/write/story'
}

/** Every event before it leaves: the screen as its page (no story ids), and signed in or not. */
function shape(event) {
  if (!event) return event
  const p = event.properties || (event.properties = {})
  if (event.event === '$pageview') {
    const screen = screenOf()
    if ('$prev_pageview_pathname' in p && lastScreen) p.$prev_pageview_pathname = lastScreen
    lastScreen = screen
  } else if ('$prev_pageview_pathname' in p && lastScreen) {
    // $pageleave: the screen being left
    p.$prev_pageview_pathname = lastScreen
  }
  const page = event.event === '$pageview' ? lastScreen : lastScreen || screenOf()
  p.$pathname = page
  p.$current_url = window.location.origin + page
  p.signed_in = Boolean(getToken())
  return event
}

function load() {
  if (!loading) {
    loading = import('posthog-js')
      .then(({ default: posthog }) => {
        posthog.init(token, {
          api_host: host,
          person_profiles: 'identified_only', // nobody is identified: no profiles
          persistence: 'localStorage+cookie', // a returning visitor is known again (retention)
          capture_pageview: false, // sent per screen by trackScreen
          capture_pageleave: true,
          autocapture: true,
          mask_all_text: true,
          enable_heatmaps: true,
          capture_dead_clicks: true,
          capture_performance: { web_vitals: true, network_timing: false },
          disable_session_recording: true,
          disable_surveys: true,
          before_send: shape,
        })
        ph = posthog
        return posthog
      })
      .catch(() => {
        loading = null
        return null
      })
  }
  return loading
}

function allowed() {
  return enabled && getConsent().analytics
}

/** Loads PostHog once analytics is allowed, now or when the visitor says so. Called once, at start. */
export function startPostHog() {
  if (!enabled || started) return
  started = true
  const go = () =>
    load().then((p) => {
      if (!p) return
      if (p.has_opted_out_capturing()) p.opt_in_capturing({ captureEventName: false })
      trackScreen()
    })
  if (allowed()) go()
  onConsent((c) => {
    if (c.analytics) go()
    else if (ph) {
      ph.opt_out_capturing()
      sentKey = ''
    }
  })
}

/** One view for the screen now in front, unless it was the last one sent. */
export function trackScreen() {
  if (!ph || !allowed()) return
  const story = window.location.pathname.startsWith('/write') ? new URLSearchParams(window.location.search).get('story') || '' : ''
  const key = `${screenOf()}|${story}`
  if (key === sentKey) return
  sentKey = key
  ph.capture('$pageview')
}

/** A screen drawn over the story's page ('image'), or '' when it closes. */
export function setOverlay(name, { silent = false } = {}) {
  const next = name || ''
  if (next === overlay) return
  overlay = next
  if (!silent) trackScreen()
}

/** One of our named events (analytics/tracker.js sends each one here as well). */
export function capture(name, params = {}) {
  if (!ph || !allowed() || NOT_FORWARDED.has(name)) return
  try {
    ph.capture(name, params)
  } catch {
    /* analytics never breaks the page */
  }
}

/** After an API call succeeds: the two steps our own tracker does not record. */
export function captureApiSuccess(method, path) {
  if (method !== 'POST') return
  if (path === '/auth/otp/send') capture('otp_requested')
  else if (path === '/auth/guest') capture('guest_start')
}
