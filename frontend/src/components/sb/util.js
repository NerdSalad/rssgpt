import { useEffect, useState } from 'react'

export const cx = (...parts) => parts.filter(Boolean).join(' ')

const RM_QUERY = '(prefers-reduced-motion: reduce)'

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.(RM_QUERY).matches
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    const mq = window.matchMedia?.(RM_QUERY)
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/** Character limits shown in post counters. `null` means no limit. */
export const PLATFORM_LIMITS = { x: 280, instagram: 2200, whatsapp: null, facebook: 63206, reddit: 40000 }
export const PLATFORMS = ['x', 'instagram', 'whatsapp', 'facebook', 'reddit']

/** Counts like X does closely enough for a UI counter: by code point. */
export const charCount = (s) => [...(s || '')].length
