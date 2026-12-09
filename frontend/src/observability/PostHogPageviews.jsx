import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { startPostHog, trackScreen } from './posthog.js'

/** Starts PostHog (once consent allows it) and reports each screen the visitor moves to. */
export default function PostHogPageviews() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    startPostHog()
  }, [])

  useEffect(() => {
    trackScreen()
  }, [pathname, search])

  return null
}
