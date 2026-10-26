import { createContext, useContext } from 'react'
import { prefersReducedMotion } from '../sb'

export const HEADER_OFFSET = -80

/** Native fallback when Lenis is off (reduced motion, touch, or not ready). */
export function nativeScrollTo(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY + HEADER_OFFSET
  window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

export const LandingScrollContext = createContext({ scrollTo: nativeScrollTo, pause: () => {}, resume: () => {} })

/** `scrollTo('#id')` that goes through Lenis when it's running. */
export function useLandingScroll() {
  return useContext(LandingScrollContext)
}
