import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { LEADER_GROUPS } from '../../data/leaders'
import { LeaderCard, RollButton, prefersReducedMotion } from '../sb'
import useMediaQuery from './useMediaQuery'

const COPIES = 4

/**
 * Auto-scrolling card row (M18; the leaders and the team) that a finger can drive. The list renders 4
 * times; only the first copy is exposed to assistive tech. The track drifts on
 * its own and wraps every copy-width; a drag moves it with the finger, and a
 * flick carries on with the finger's speed and slows to a stop before the
 * drift picks up again. Hover or keyboard focus pauses the drift. A drag never
 * opens the card it started on. Under reduced motion there is no drift and no
 * glide, but the row still follows a drag.
 */
export function DriftRow({ items, duration, reverse = false, render }) {
  const trackRef = useRef(null)
  const state = useRef({ x: 0, v: 0, drag: false, lastX: 0, lastT: 0, moved: 0, paused: false })

  useEffect(() => {
    const reduced = prefersReducedMotion()
    const dir = reverse ? 1 : -1
    const track = trackRef.current
    let raf
    let prev = 0
    // Measured when it changes, not every frame: reading it makes the browser lay the page out again.
    let copyW = track.scrollWidth / COPIES
    const ro = new ResizeObserver(() => { copyW = track.scrollWidth / COPIES })
    ro.observe(track)
    const tick = (now) => {
      const dt = Math.min(64, now - prev)
      prev = now
      const s = state.current
      if (!s.drag) {
        if (!reduced && Math.abs(s.v) > 0.02) {
          // A flick glides on and slows down.
          s.x += s.v * dt
          s.v *= Math.pow(0.94, dt / 16)
        } else {
          s.v = 0
          if (!reduced && !s.paused && !document.hidden) s.x += (dir * copyW * dt) / (duration * 1000)
        }
      }
      if (copyW > 0) {
        while (s.x <= -copyW) s.x += copyW
        while (s.x > 0) s.x -= copyW
      }
      track.style.transform = `translate3d(${s.x}px,0,0)`
      raf = requestAnimationFrame(tick)
    }
    // Only while the row is on screen, or nearly.
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      prev = performance.now()
      if (e.isIntersecting) raf = requestAnimationFrame(tick)
    }, { rootMargin: '200px' })
    io.observe(track.parentElement)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
    }
  }, [duration, reverse])

  const s = state.current
  const down = (e) => {
    s.drag = true
    s.v = 0
    s.moved = 0
    s.lastX = e.clientX
    s.lastT = e.timeStamp
  }
  const move = (e) => {
    if (!s.drag) return
    const dx = e.clientX - s.lastX
    const dt = Math.max(1, e.timeStamp - s.lastT)
    s.x += dx
    s.moved += Math.abs(dx)
    // Smoothed, so the release speed is the finger's, not one jittery sample.
    s.v = 0.7 * (dx / dt) + 0.3 * s.v
    s.lastX = e.clientX
    s.lastT = e.timeStamp
  }
  const up = (e) => {
    if (!s.drag) return
    s.drag = false
    // A finger that stopped before lifting doesn't fling the row.
    if (e.timeStamp - s.lastT > 80) s.v = 0
  }

  return (
    <div
      className="sb-lc-viewport pt-2 pb-6"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={(e) => {
        up(e)
        s.paused = false
      }}
      onPointerEnter={(e) => (s.paused = e.pointerType === 'mouse')}
      onFocus={() => (s.paused = true)}
      onBlur={() => (s.paused = false)}
      // A drag is not a tap: don't open the card it started on.
      onClickCapture={(e) => {
        if (s.moved > 8) {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
    >
      <div ref={trackRef} className="sb-lc-track">
        {Array.from({ length: COPIES }, (_, c) => items.map((item) => render(item, c)))}
      </div>
    </div>
  )
}

export default function Voices() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const small = useMediaQuery('(max-width: 767px)')

  return (
    <section id="voices" className="flex scroll-mt-20 flex-col gap-10 pt-[clamp(40px,5vw,72px)] pb-[clamp(48px,6vw,96px)]">
      <div className="flex flex-wrap items-end justify-between gap-5 px-4 sm:px-[clamp(16px,4vw,48px)]">
        <h2 className="hd lp-h2 m-0 text-[clamp(56px,8vw,128px)]">
          {t('landing.voices.h1')}
          <br />
          {t('landing.voices.h2')}
        </h2>
        <p className="bd m-0 max-w-[400px] text-ink-2">{t('landing.voices.body')}</p>
      </div>

      {LEADER_GROUPS.map((g) => (
        <div key={g.id} className="flex flex-col gap-3.5">
          <h3 className="mx-4 flex flex-wrap items-baseline gap-x-3.5 gap-y-1 border-t-[1.5px] border-ink pt-4 font-normal sm:mx-[clamp(16px,4vw,48px)]">
            <span className="hd text-[28px] sm:text-[36px]">{g.title[lang]}</span>
            {/* The alternate-script title appears in English mode only, so Hindi mode stays Hindi-only. */}
            {lang === 'en' && <span lang="hi" className="font-serif text-[18px] text-muted">{g.title.hi}</span>}
            <span className="ml-auto font-mono text-[13px] text-muted">
              {t('landing.voices.count', { n: String(g.leaders.length).padStart(2, '0') })}
            </span>
          </h3>
          <DriftRow
            items={g.leaders}
            duration={g.duration}
            reverse={g.reverse}
            render={(l, c) => (
              <LeaderCard
                key={`${c}-${l.slug}`}
                leader={l}
                lang={lang}
                width={small ? 200 : 248}
                copy={c > 0}
                className={c > 0 ? 'sb-lc-copy' : undefined}
                to={`/start?voice=${l.slug}`}
              />
            )}
          />
        </div>
      ))}

      <div className="flex justify-center px-4 pt-2 sm:px-[clamp(16px,4vw,48px)]">
        <RollButton to="/start" variant="accent" size="xl" className="shadow-[0_14px_40px_rgba(226,97,28,.35)]">
          {t('landing.voices.cta')}
        </RollButton>
      </div>
    </section>
  )
}
