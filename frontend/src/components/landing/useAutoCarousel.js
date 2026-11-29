import { useEffect } from 'react'
import { prefersReducedMotion } from '../sb'

const STEP_MS = 3600
// After a touch, wheel or key on a row, it is left alone for this long.
const PAUSE_MS = 8000

/**
 * Phones: the landing page's swipe rows (.lp-snap, see landing.css) move on
 * their own, one card at a time, and wrap round to the first. A row moves only
 * while it is on screen and the tab is open; a touch, wheel or key press on it
 * (the visitor taking over) pauses it for a while. Not under reduced motion.
 */
export default function useAutoCarousel(selector = '.lp-snap') {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const stops = []
    document.querySelectorAll(selector).forEach((row) => {
      let visible = false
      let pausedUntil = 0
      const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }, { threshold: 0.45 })
      io.observe(row)
      const pause = () => { pausedUntil = Date.now() + PAUSE_MS }
      const events = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'focusin']
      events.forEach((ev) => row.addEventListener(ev, pause, { passive: true }))

      const timer = setInterval(() => {
        const cards = [...row.children]
        // Only a row that scrolls (a phone); a wide screen shows it as a grid.
        if (!visible || document.hidden || Date.now() < pausedUntil || cards.length < 2 || row.scrollWidth <= row.clientWidth + 2) return
        const rowLeft = row.getBoundingClientRect().left
        const pad = parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0
        const lefts = cards.map((c) => c.getBoundingClientRect().left - rowLeft)
        // The card now at the start edge, and the one after it (the first again at the end).
        const at = lefts.reduce((best, x, i) => (Math.abs(x - pad) < Math.abs(lefts[best] - pad) ? i : best), 0)
        const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4
        const next = atEnd || at === cards.length - 1 ? 0 : at + 1
        row.scrollTo({ left: Math.max(0, row.scrollLeft + lefts[next] - pad), behavior: 'smooth' })
      }, STEP_MS)

      stops.push(() => {
        clearInterval(timer)
        io.disconnect()
        events.forEach((ev) => row.removeEventListener(ev, pause))
      })
    })
    return () => stops.forEach((stop) => stop())
  }, [selector])
}
