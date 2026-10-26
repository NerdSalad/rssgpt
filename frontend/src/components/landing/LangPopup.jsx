import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getToken } from '../../api'
import { track } from '../../analytics'
import { HAD_STORED_LANG, rememberLang } from '../../i18n'
import { cx, Icons, Wordmark } from '../sb'
import { useLandingScroll } from './scroll'

// After the arrival curtain has wiped away (about 1 s once `ready`).
const OPEN_DELAY_MS = 1200
const CLOSE_MS = 250
// Shown at most once per page load, even if the landing page remounts.
let shownThisLoad = false

const OPTIONS = [
  { code: 'hi', name: 'हिंदी', sample: 'राष्ट्र की बात, आपकी आवाज़ में।', recommended: true },
  { code: 'en', name: 'English', sample: "The nation's cause, in your voice." },
]

/**
 * First-visit language pop-up (Addendum 2, part B). Only on the landing page,
 * only for a browser that never chose a language and isn't signed in. The page
 * is already in Hindi underneath; picking a card only sets the pending choice,
 * Continue applies it, and Close / Esc / the backdrop keep Hindi. Any of them
 * stores the choice, so it never shows again on this browser.
 * `ready`: the landing arrival animation has finished.
 */
export default function LangPopup({ ready = true }) {
  const { i18n } = useTranslation()
  const { pause, resume } = useLandingScroll()
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [pending, setPending] = useState('hi')
  const dialogRef = useRef(null)
  const cardRefs = useRef([])
  // Read at first render: the landing page ends the session right after.
  const [hadSession] = useState(() => !!getToken())

  useEffect(() => {
    if (!ready || HAD_STORED_LANG || shownThisLoad || hadSession) return
    const id = setTimeout(() => {
      shownThisLoad = true
      setOpen(true)
    }, OPEN_DELAY_MS)
    return () => clearTimeout(id)
  }, [ready, hadSession])

  // While open: no page scroll, smooth scrolling paused, focus on the choice.
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    pause()
    cardRefs.current[OPTIONS.findIndex((o) => o.code === pending)]?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      resume()
    }
    // Focus the preselected card on open only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pause, resume])

  const close = useCallback(
    (language, method) => {
      if (closing) return
      rememberLang(language)
      track('language_select', { language, source: 'first_visit_popup', method })
      if (language !== i18n.language) i18n.changeLanguage(language)
      setClosing(true)
      setTimeout(() => {
        setOpen(false)
        setClosing(false)
        // Return focus to where the language lives, so it is learnt.
        const toggle = document.getElementById('site-lang-toggle')
        ;(toggle?.querySelector('[aria-pressed="true"]') || toggle?.querySelector('button'))?.focus()
      }, CLOSE_MS)
    },
    [closing, i18n],
  )

  const dismiss = useCallback(() => close(i18n.language, 'dismiss'), [close, i18n.language])

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      dismiss()
      return
    }
    if (e.key !== 'Tab') return
    // Keep focus inside the dialog.
    const focusables = [...dialogRef.current.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null)
    if (!focusables.length) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const onRadioKey = (e, i) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (step === undefined) return
    e.preventDefault()
    const next = (i + step + OPTIONS.length) % OPTIONS.length
    setPending(OPTIONS[next].code)
    cardRefs.current[next]?.focus()
  }

  if (!open) return null

  return (
    <div
      className={cx('sb-lp-backdrop fixed inset-0 z-[900] flex items-start justify-center overflow-y-auto bg-[rgba(21,18,14,.62)] px-4 pt-[clamp(48px,10vh,140px)] pb-4', closing && 'is-closing')}
      onMouseDown={(e) => e.target === e.currentTarget && dismiss()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lang-popup-title"
        onKeyDown={onKeyDown}
        className="sb-lp-card w-full max-w-[640px] overflow-auto rounded-[32px] bg-paper text-ink shadow-[0_40px_90px_rgba(0,0,0,.4)] max-sm:max-h-[calc(100dvh-32px)]"
      >
        <div className="flex items-center justify-between gap-4 bg-saffron px-7 py-5">
          <div className="flex flex-col gap-1">
            <span lang="hi" className="font-serif text-[26px] leading-[1.4] font-extrabold">जय श्री राम</span>
            <Wordmark size={24} tone="saffron" />
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="बंद करें / Close"
            className="grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-ink text-ink hover:bg-saffron-deep/20"
          >
            <Icons.Close size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-6 p-7">
          <h2 id="lang-popup-title" className="m-0 flex flex-col gap-1">
            <span lang="hi" className="font-display text-[46px] leading-[1.15] font-bold">अपनी भाषा चुनें</span>
            <span lang="en" className="font-display text-[24px] leading-none font-semibold tracking-[.02em] uppercase">Choose your language</span>
          </h2>

          <div role="radiogroup" aria-labelledby="lang-popup-title" className="grid gap-4 pt-2 sm:grid-cols-2">
            {OPTIONS.map((o, i) => {
              const on = pending === o.code
              return (
                <button
                  key={o.code}
                  ref={(el) => (cardRefs.current[i] = el)}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  lang={o.code}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setPending(o.code)}
                  onKeyDown={(e) => onRadioKey(e, i)}
                  className={cx(
                    'sb-lp-option relative flex min-h-[150px] flex-col justify-between gap-4 rounded-[24px] border-2 p-5 text-left',
                    on ? 'border-saffron bg-card' : 'border-line bg-paper hover:border-ink-2',
                  )}
                >
                  {o.recommended && (
                    <span className="absolute -top-3 left-5 rounded-full bg-ink px-3 py-1 text-[12px] leading-none font-semibold text-paper">
                      अनुशंसित · Recommended
                    </span>
                  )}
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-[32px] leading-[1.15] font-bold sm:text-[40px]">{o.name}</span>
                    <span
                      aria-hidden="true"
                      className={cx('grid size-7 shrink-0 place-items-center rounded-full', on ? 'bg-saffron text-ink' : 'border-2 border-line')}
                    >
                      {on && <Icons.Check size={16} strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="font-serif text-[16px] leading-[1.6] text-ink-2">{o.sample}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => close(pending, 'continue')}
            className="sb-btn inline-flex h-[60px] w-full items-center justify-center gap-3 rounded-full bg-ink pr-3 pl-6 font-display text-[22px] font-bold text-paper"
          >
            <span lang={pending}>{pending === 'hi' ? 'आगे बढ़ें' : 'Continue'}</span>
            <span className="grid size-9 place-items-center rounded-full bg-saffron text-ink">
              <Icons.ArrowRight size={18} className="sb-arr" />
            </span>
          </button>

          <p className="m-0 text-center text-[14px] text-muted">
            <span lang="hi">आप इसे कभी भी ऊपर से बदल सकते हैं</span> · <span lang="en">You can change this anytime from the top bar</span>
          </p>
        </div>
      </div>
    </div>
  )
}
