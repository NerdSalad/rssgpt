import { useCallback, useEffect, useMemo, useRef } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { prefersReducedMotion } from '../components/sb'
import { HEADER_OFFSET, LandingScrollContext, nativeScrollTo } from '../components/landing/scroll'

const isCoarsePointer = () => window.matchMedia?.('(pointer: coarse)').matches

/**
 * Landing-only shell: smooth scrolling (M1) via Lenis. Off for reduced motion
 * and touch devices, where native scrolling is better.
 */
export default function LandingLayout({ children }) {
  const lenisRef = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion() || isCoarsePointer()) return
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, autoRaf: true, anchors: false })
    lenisRef.current = lenis
    return () => {
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  const scrollTo = useCallback((target) => {
    const lenis = lenisRef.current
    if (lenis) lenis.scrollTo(target, { offset: HEADER_OFFSET })
    else nativeScrollTo(target)
  }, [])

  const pause = useCallback(() => lenisRef.current?.stop(), [])
  const resume = useCallback(() => lenisRef.current?.start(), [])

  const value = useMemo(() => ({ scrollTo, pause, resume }), [scrollTo, pause, resume])

  return <LandingScrollContext.Provider value={value}>{children}</LandingScrollContext.Provider>
}
