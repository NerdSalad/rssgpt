import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { PARTY } from '../../data/partyRoles'
import { cx, Icons, Wordmark } from '../sb'
import { AUDIENCES } from './audience.js'

const ICON = {
  neta: <img src={PARTY.symbol} alt="" width="34" height="34" className="size-[34px] object-contain" />,
  // A bhagwa dhwaj on its staff.
  sangh: (
    <svg aria-hidden="true" width="34" height="34" viewBox="0 0 32 32">
      <path d="M8 3v27" stroke="#15120E" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M9 4c5 1 9 3.5 15 4.5L17 12l7 3.5C18 17 13 15 9 15.5z" fill="#E2611C" />
    </svg>
  ),
}

/**
 * Asked after every sign-in, once the curtain has lifted, the way the landing
 * page asks for the language: is this a politician (the party's news, as
 * before) or a swayamsevak (stories from the Sarsanghchalak's speeches)?
 * The choice can be changed any time from the account menu.
 */
export default function AudiencePopup({ open, current, onChoose }) {
  const { t } = useTranslation()
  const [pending, setPending] = useState(current)
  const dialogRef = useRef(null)
  const cardRefs = useRef([])

  useEffect(() => {
    if (!open) return undefined
    setPending(current)
    const prev = document.activeElement
    requestAnimationFrame(() => cardRefs.current[AUDIENCES.indexOf(current)]?.focus())
    return () => prev?.focus?.()
  }, [open, current])

  if (!open) return null

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onChoose(current)
      return
    }
    if (e.key !== 'Tab') return
    const items = [...dialogRef.current.querySelectorAll('button:not([disabled])')].filter((el) => el.tabIndex !== -1)
    const first = items[0]
    const last = items.at(-1)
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
    const next = (i + step + AUDIENCES.length) % AUDIENCES.length
    setPending(AUDIENCES[next])
    cardRefs.current[next]?.focus()
  }

  return createPortal(
    <div
      className="sb-lp-backdrop fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-[rgba(21,18,14,.45)] px-4 pt-[clamp(32px,9vh,120px)] pb-4"
      onMouseDown={(e) => e.target === e.currentTarget && onChoose(current)}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="aud-title"
        onKeyDown={onKeyDown}
        className="sb-lp-card w-full max-w-[680px] overflow-auto rounded-[32px] bg-paper text-ink shadow-[0_40px_90px_rgba(0,0,0,.4)] max-sm:max-h-[calc(100dvh-32px)]"
      >
        <div className="flex items-center justify-between gap-4 bg-saffron px-7 py-5">
          <div className="flex flex-col gap-1">
            <span lang="hi" className="font-serif text-[26px] leading-[1.4] font-extrabold">जय श्री राम</span>
            <Wordmark size={24} tone="saffron" />
          </div>
          <button
            type="button"
            onClick={() => onChoose(current)}
            aria-label={t('app.audience.close')}
            className="grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-ink text-ink hover:bg-saffron-deep/20"
          >
            <Icons.Close size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-6 p-7">
          <h2 id="aud-title" className="m-0 flex flex-col gap-1.5">
            <span className="font-display text-[40px] leading-[1.1] font-bold sm:text-[46px]">{t('app.audience.title')}</span>
            <span className="text-[16px] text-ink-2">{t('app.audience.sub')}</span>
          </h2>

          <div role="radiogroup" aria-labelledby="aud-title" className="grid gap-4 sm:grid-cols-2">
            {AUDIENCES.map((id, i) => {
              const on = pending === id
              return (
                <button
                  key={id}
                  ref={(el) => (cardRefs.current[i] = el)}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setPending(id)}
                  onDoubleClick={() => onChoose(id)}
                  onKeyDown={(e) => onRadioKey(e, i)}
                  className={cx(
                    'sb-lp-option relative flex min-h-[200px] flex-col gap-4 rounded-[24px] border-2 p-5 text-left',
                    on ? 'border-saffron bg-card' : 'border-line bg-paper hover:border-ink-2',
                  )}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className={cx('grid size-14 place-items-center rounded-2xl', id === 'neta' ? 'bg-[linear-gradient(140deg,#F07A1A,#B8470C)]' : 'bg-saffron-tint')}>
                      {ICON[id]}
                    </span>
                    <span aria-hidden="true" className={cx('grid size-7 shrink-0 place-items-center rounded-full', on ? 'bg-saffron text-ink' : 'border-2 border-line')}>
                      {on && <Icons.Check size={16} strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-display text-[32px] leading-[1.1] font-bold">{t(`app.audience.${id}`)}</span>
                    <span className="text-[13px] font-semibold tracking-[.04em] text-saffron-deep uppercase">{t(`app.audience.${id}Tag`)}</span>
                  </span>
                  <span className="font-serif text-[15.5px] leading-[1.6] text-ink-2">{t(`app.audience.${id}Body`)}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => onChoose(pending)}
            className="sb-btn inline-flex h-[60px] w-full items-center justify-center gap-3 rounded-full bg-ink pr-3 pl-6 font-display text-[22px] font-bold text-paper"
          >
            {t('app.audience.continue')}
            <span className="grid size-9 place-items-center rounded-full bg-saffron text-ink">
              <Icons.ArrowRight size={18} className="sb-arr" />
            </span>
          </button>
          <p className="m-0 text-center text-[14px] text-muted">{t('app.audience.later')}</p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
