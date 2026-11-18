import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import RssLogo from '../brand/RssLogo'
import SuryodayLoader from '../brand/SuryodayLoader'
import Marquee from './Marquee'
import { cx, prefersReducedMotion } from './util'

/**
 * The page-transition loader (Addendum 2, part A): a saffron curtain that
 * covers the moment between two pages, so there is never a blank flash.
 *
 *   const loader = useLoader()
 *   await loader.run({ variant: 'signup', role }, async () => { ...real work })
 *   navigate('/write')        // run() has resolved: the curtain lifts next
 *
 * Variants: 'signup' and 'google' (headline + three steps), 'page' (short),
 * 'landing' (arrival on the landing page: starts closed, plays the full
 * sunrise, and stays up behind the language pop-up until a language is chosen),
 * 'ready' (after the first-time questions: a short "let's begin" before /write),
 * 'welcome' (logging in to an account: the diya and "welcome back").
 * `hold()` is the router's version: the curtain only appears if the next page
 * takes longer than 300 ms, and the returned function releases it.
 */

const LoaderContext = createContext(null)

export function useLoader() {
  return useContext(LoaderContext)
}

export class LoaderTimeout extends Error {
  constructor() {
    super('loader timeout')
    this.name = 'LoaderTimeout'
  }
}

const MIN_MS = { signup: 900, google: 900, page: 450, landing: 2400, ready: 1800, welcome: 1600 }
const BAR_MS = { signup: 2000, google: 2000, page: 600, landing: 2300, ready: 1700, welcome: 1500 }
// Signing in can meet a cold server (Lambda start-up, then the auth call), so
// those curtains wait longer before giving up.
const TIMEOUT_MS = { signup: 30000, google: 30000, page: 12000, landing: 12000, welcome: 12000 }
const STEP_AT_MS = [600, 1000, 1400]
const CONTENT_OUT_MS = 300
const WIPE_MS = 750
const PAGE_DELAY_MS = 300

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function focusPageHeading() {
  const h = document.querySelector('main h1, h1')
  if (!h) return
  if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1')
  h.focus({ preventScroll: true })
}

export function LoaderProvider({ children }) {
  // { variant, role, runId, done, out } while the curtain is up, else null.
  const [curtain, setCurtain] = useState(null)
  const [toast, setToast] = useState('')
  const shownAt = useRef(0)
  const { t } = useTranslation()

  const begin = useCallback(({ variant = 'page', role = '' } = {}) => {
    shownAt.current = performance.now()
    setCurtain({ variant, role, runId: shownAt.current, done: false, out: false })
  }, [])

  const lift = useCallback(() => {
    setCurtain((c) => c && { ...c, done: true, out: true })
    const root = document.getElementById('root')
    const reduced = prefersReducedMotion()
    if (root && !reduced) {
      root.classList.remove('sb-page-reveal')
      void root.offsetWidth
      root.classList.add('sb-page-reveal')
      setTimeout(() => root.classList.remove('sb-page-reveal'), CONTENT_OUT_MS + 700)
    }
    setTimeout(() => {
      setCurtain(null)
      focusPageHeading()
    }, reduced ? 300 : CONTENT_OUT_MS + WIPE_MS)
  }, [])

  const run = useCallback(
    async (opts, task) => {
      const variant = opts?.variant || 'page'
      begin({ ...opts, variant })
      let timer
      // `timeout: false` when the task waits on the visitor (the landing
      // page's language choice), not on the network.
      const timeout = new Promise((_, reject) => {
        if (opts?.timeout !== false) timer = setTimeout(() => reject(new LoaderTimeout()), TIMEOUT_MS[variant] || 12000)
      })
      try {
        const result = await Promise.race([Promise.resolve().then(task), timeout])
        const left = MIN_MS[variant] - (performance.now() - shownAt.current)
        if (left > 0) await sleep(left)
        // Every step ticked, briefly, before the exit.
        setCurtain((c) => c && { ...c, done: true })
        if (variant !== 'page') await sleep(200)
        // After the caller's navigation (it runs as soon as this resolves).
        setTimeout(lift, 0)
        return result
      } catch (err) {
        setCurtain(null)
        if (err instanceof LoaderTimeout) setToast(t('loader.timeout'))
        throw err
      } finally {
        clearTimeout(timer)
      }
    },
    [begin, lift, t],
  )

  const hold = useCallback(() => {
    let shown = false
    const timer = setTimeout(() => {
      shown = true
      begin({ variant: 'page' })
    }, PAGE_DELAY_MS)
    return async () => {
      clearTimeout(timer)
      if (!shown) return
      const left = MIN_MS.page - (performance.now() - shownAt.current)
      if (left > 0) await sleep(left)
      setCurtain((c) => c && { ...c, done: true })
      lift()
    }
  }, [begin, lift])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 7000)
    return () => clearTimeout(id)
  }, [toast])

  // up: a curtain is on screen, so a pop-up waits for it to lift.
  const value = useMemo(() => ({ run, hold, up: Boolean(curtain) }), [run, hold, curtain])

  return (
    <LoaderContext.Provider value={value}>
      {children}
      {curtain && createPortal(<Curtain {...curtain} />, document.body)}
      {toast &&
        createPortal(
          <div role="alert" className="fixed inset-x-4 bottom-6 z-[1001] mx-auto flex max-w-md items-center gap-4 rounded-2xl bg-ink px-5 py-4 text-[16px] text-paper shadow-[0_20px_50px_rgba(0,0,0,.35)]">
            <span className="flex-1">{toast}</span>
            <button type="button" onClick={() => setToast('')} className="min-h-11 shrink-0 rounded-full border-[1.5px] border-paper px-4 font-semibold">
              {t('loader.dismiss')}
            </button>
          </div>,
          document.body,
        )}
    </LoaderContext.Provider>
  )
}

/**
 * The diya (Addendum 3 B, drawn as in RssLoader.dc.html): an ink bowl and
 * base, a saffron rim line, the wick, and a two-tone flame that flickers in
 * a pulsing glow. Shown only on the 'ready' curtain, after the questions.
 */
function Diya({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false" className="overflow-visible">
      <defs>
        <radialGradient id="sb-ld-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,214,120,.85)" />
          <stop offset="70%" stopColor="rgba(255,214,120,0)" />
        </radialGradient>
      </defs>
      <circle className="sb-ld-glow" cx="50" cy="52" r="34" fill="url(#sb-ld-glow)" />
      <g className="sb-ld-flame">
        <path d="M50 14 C59 28 61 40 50 50 C39 40 41 28 50 14 Z" fill="#FFD27A" />
        <path d="M50 26 C55 34 55 42 50 47 C45 42 45 34 50 26 Z" fill="#B8470C" />
      </g>
      <path d="M50 50 V56" stroke="#15120E" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M14 58 H86 Q82 80 50 82 Q18 80 14 58 Z" fill="#15120E" />
      <path d="M20 62 Q50 70 80 62" fill="none" stroke="#E2611C" strokeWidth="2" opacity=".8" />
      <path d="M36 82 H64 L60 90 H40 Z" fill="#15120E" />
    </svg>
  )
}

function Tick() {
  return (
    <svg className="sb-ld-tick" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

const BAND = 'JAI SHREE RAM ✦ जय श्री राम ✦ RASHTRA ✦ JATI ✦ SANSKRITI ✦ भारत माता की जय ✦'

function Curtain({ variant, role, runId, done, out }) {
  const { t } = useTranslation()
  const ref = useRef(null)
  const reduced = prefersReducedMotion()
  const isPage = variant === 'page'
  const steps =
    variant === 'signup'
      ? [t('loader.s.created'), t('loader.s.role', { role }), t('loader.s.stories')]
      : variant === 'google'
        ? [t('loader.s.google'), t('loader.s.profile'), t('loader.s.stories')]
        : []
  const noSteps = steps.length === 0

  // Steps arrive one by one; under reduced motion they are all there at once.
  const [visible, setVisible] = useState(reduced || noSteps ? steps.length : 0)
  useEffect(() => {
    if (reduced || noSteps) return
    const timers = STEP_AT_MS.map((ms, i) => setTimeout(() => setVisible(i + 1), ms))
    return () => timers.forEach(clearTimeout)
  }, [runId, reduced, noSteps])

  // Pause the flame and the band when the tab is hidden.
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const on = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  // While it is up: the page underneath is inert (focus stays here) and busy.
  useEffect(() => {
    const root = document.getElementById('root')
    const main = document.querySelector('main')
    root?.setAttribute('inert', '')
    main?.setAttribute('aria-busy', 'true')
    ref.current?.focus({ preventScroll: true })
    return () => {
      root?.removeAttribute('inert')
      document.querySelectorAll('main[aria-busy]').forEach((m) => m.removeAttribute('aria-busy'))
    }
  }, [])

  const headline = t(`loader.${variant}`)
  const current = steps[Math.max(0, Math.min(visible, steps.length) - 1)] || ''

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={cx('sb-ld', variant === 'landing' && 'is-intro', out && 'is-out', hidden && 'is-paused')}
      style={{ '--bar': `${BAR_MS[variant]}ms` }}
    >
      <p role="status" aria-live="polite" className="sr-only-sb">
        {`${t('loader.l1')}. ${headline}${current ? ` ${current}${done ? '' : '…'}` : ''}`}
      </p>

      <div className="sb-ld-content flex flex-1 items-center justify-center px-6 py-12" aria-hidden="true">
        <div className={cx('flex w-full max-w-5xl flex-col items-center gap-8 md:flex-row md:justify-center md:gap-14', isPage && 'md:gap-10')}>
          <div className="sb-ld-pop shrink-0" style={{ '--d': '.35s' }}>
            {/* The diya lights for "Let's begin" after the first-time questions,
                and for a login (welcome, google). Every other curtain plays the
                Surya Uday flag rising. */}
            {variant === 'ready' || variant === 'welcome' || variant === 'google' ? (
              <Diya size={220} />
            ) : (
              <SuryodayLoader size={isPage ? 120 : 220} color="#15120E" sunColor="#15120E" loop={false} />
            )}
          </div>
          <div className="flex min-w-0 flex-col items-center gap-5 text-center md:items-start md:text-left">
            <span className="sb-ld-pop" style={{ '--d': '.25s' }}>
              <RssLogo size={30} tone="saffron" />
            </span>
            <h2 className="hd sb-ld-headline m-0 text-[clamp(52px,8.6vw,92px)] leading-[.95]">
              <span className="sb-ld-line">
                <span style={{ '--d': '.45s' }}>{t('loader.l1')}</span>
              </span>
              <span className="sb-ld-line text-paper">
                <span style={{ '--d': '.55s' }}>{headline}</span>
              </span>
            </h2>

            {steps.length > 0 && (
              <ol className="m-0 flex list-none flex-col gap-3 p-0">
                {steps.slice(0, visible).map((label, i) => {
                  const last = i === steps.length - 1
                  const ticked = done || !last
                  return (
                    <li key={i} className="sb-ld-step flex items-center gap-3 text-[19px] font-semibold">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-paper">
                        {ticked ? <Tick /> : <span className="sb-ld-dot size-2 rounded-full bg-paper" />}
                      </span>
                      <span>
                        {label}
                        {last && !done && <span className="sb-ld-dots" />}
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}

            <div className={cx('sb-ld-bar h-2 w-full overflow-hidden rounded-full bg-[rgba(21,18,14,.18)]', isPage ? 'max-w-[200px]' : 'max-w-[420px]', done && 'is-done')}>
              <span className="block h-full rounded-full bg-ink" />
            </div>
          </div>
        </div>
      </div>

      {!isPage && (
        <div aria-hidden="true" className="sb-ld-band -mx-6 mb-10 -rotate-2 bg-ink py-3 text-paper">
          <Marquee text={BAND} duration={30} itemClassName="font-display text-[26px] font-bold uppercase leading-tight" />
        </div>
      )}
    </div>
  )
}
