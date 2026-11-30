import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { track } from '../../analytics'
import { rememberLang } from '../../i18n'
import { cx, Icons, Wordmark } from '../sb'
import { useLandingScroll } from './scroll'
import useMediaQuery from './useMediaQuery'

const CLOSE_MS = 250

const OPTIONS = [
  { code: 'hi', name: 'हिंदी', sample: 'संगठित हों, हिंदुत्व सशक्त करें, भारत की रक्षा करें।', recommended: true },
  { code: 'en', name: 'English', sample: 'Unite and strengthen Hindutva to defend Bharat.' },
]

/**
 * Language pop-up (Addendum 2, part B), asked on every arrival on the landing
 * page: it opens over the arrival curtain once the sunrise has played, and the
 * page is shown only after it closes, already in the chosen language. The
 * current language is preselected (Hindi for a new visitor); picking a card
 * only sets the pending choice, Continue applies it, and Close / Esc / the
 * backdrop keep the current language. The choice is stored, so the rest of
 * the site uses it.
 *
 * Controlled by the landing page: `open`, and `onDone` once it has closed.
 * Rendered into <body>, because the page under the curtain is inert.
 */
export default function LangPopup({ open, onDone }) {
  const { i18n } = useTranslation()
  const { pause, resume } = useLandingScroll()
  const [closing, setClosing] = useState(false)
  const narrow = useMediaQuery('(max-width: 479px)')
  const [pending, setPending] = useState(() => (i18n.language === 'en' ? 'en' : 'hi'))
  const dialogRef = useRef(null)
  const cardRefs = useRef([])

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
      // The curtain lifts next and puts focus on the page heading.
      setTimeout(() => {
        setClosing(false)
        onDone?.(language)
      }, CLOSE_MS)
    },
    [closing, i18n, onDone],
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

  return createPortal(
    <div
      className={cx('sb-lp-backdrop fixed inset-0 z-[1100] flex items-center justify-center overflow-y-auto bg-[rgba(21,18,14,.3)] px-4 py-3 sm:items-start sm:pt-[clamp(48px,10vh,140px)] sm:pb-4', closing && 'is-closing')}
      onMouseDown={(e) => e.target === e.currentTarget && dismiss()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lang-popup-title"
        onKeyDown={onKeyDown}
        className="sb-lp-card w-full max-w-[640px] overflow-auto rounded-[32px] bg-paper text-ink shadow-[0_40px_90px_rgba(0,0,0,.4)] max-sm:max-h-[calc(100dvh-24px)]"
      >
        <div className="flex items-center gap-2.5 bg-saffron px-4 py-2.5 sm:gap-5 sm:px-7 sm:py-5">
          <Wordmark size={narrow ? 25 : 34} tone="saffron" />
          <span lang="hi" className="ml-auto font-serif text-[20px] leading-[1.3] font-extrabold whitespace-nowrap min-[480px]:text-[34px]">जय श्री राम</span>
          <button
            type="button"
            onClick={dismiss}
            aria-label="बंद करें / Close"
            className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink text-ink hover:bg-saffron-deep/20 sm:size-11"
          >
            <Icons.Close size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-3.5 p-4 sm:gap-6 sm:p-7">
          <h2 id="lang-popup-title" className="m-0 flex flex-col gap-1">
            <span lang="hi" className="font-display text-[32px] leading-[1.15] font-bold sm:text-[46px]">अपनी भाषा चुनें</span>
            <span lang="en" className="font-display text-[17px] leading-none font-semibold tracking-[.02em] uppercase sm:text-[24px]">Choose your language</span>
          </h2>

          <div role="radiogroup" aria-labelledby="lang-popup-title" className="grid gap-3.5 pt-2.5 sm:grid-cols-2 sm:gap-4 sm:pt-2">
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
                    'sb-lp-option relative flex flex-col justify-between gap-1.5 rounded-[20px] border-2 p-3.5 text-left sm:min-h-[150px] sm:gap-4 sm:rounded-[24px] sm:p-5',
                    on ? 'border-saffron bg-card' : 'border-line bg-paper hover:border-ink-2',
                  )}
                >
                  {o.recommended && (
                    <span className="absolute -top-3 left-5 rounded-full bg-ink px-3 py-1 text-[12px] leading-none font-semibold text-paper">
                      अनुशंसित · Recommended
                    </span>
                  )}
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-[28px] leading-[1.15] font-bold sm:text-[40px]">{o.name}</span>
                    <span
                      aria-hidden="true"
                      className={cx('grid size-7 shrink-0 place-items-center rounded-full', on ? 'bg-saffron text-ink' : 'border-2 border-line')}
                    >
                      {on && <Icons.Check size={16} strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="line-clamp-2 font-serif text-[14px] leading-[1.5] text-ink-2 sm:line-clamp-none sm:text-[16px] sm:leading-[1.6]">{o.sample}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => close(pending, 'continue')}
            className="sb-btn inline-flex h-[52px] w-full items-center justify-center gap-3 rounded-full bg-ink pr-3 pl-6 font-display text-[20px] font-bold text-paper sm:h-[60px] sm:text-[22px]"
          >
            <span lang={pending}>{pending === 'hi' ? 'आगे बढ़ें' : 'Continue'}</span>
            <span className="grid size-9 place-items-center rounded-full bg-saffron text-ink">
              <Icons.ArrowRight size={18} className="sb-arr" />
            </span>
          </button>

          <p className="m-0 text-center text-[13px] text-muted sm:text-[14px]">
            <span lang="hi">आप इसे कभी भी ऊपर से बदल सकते हैं</span> · <span lang="en">You can change this anytime from the top bar</span>
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
