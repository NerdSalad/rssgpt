import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { capturePageview } from './posthog.js'

export default function PostHogPageviews() {
  const { pathname } = useLocation()
  const previousPath = useRef()

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    capturePageview(pathname)
  }, [pathname])

  return null
}
