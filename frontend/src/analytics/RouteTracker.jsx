import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { onConsent } from './consent.js'
import { startSessionTracking, track } from './tracker.js'

/** A page_view on every route change, and the session's start and length (src/analytics/tracker.js). */
export default function RouteTracker() {
  const { pathname } = useLocation()
  const last = useRef('')
  useEffect(() => {
    startSessionTracking()
    // Consent given on this page: count the page now rather than at the next one.
    return onConsent((c) => { if (c.analytics) track('page_view') })
  }, [])
  useEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    track('page_view')
  }, [pathname])
  return null
}
