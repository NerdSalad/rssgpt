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
      className="sb-lp-backdrop fixed inset-0 z-[1100] flex items-center justify-center overflow-y-auto bg-[rgba(21,18,14,.45)] px-4 py-3 sm:items-start sm:pt-[clamp(32px,9vh,120px)] sm:pb-4"
      onMouseDown={(e) => e.target === e.currentTarget && onChoose(current)}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="aud-title"
        onKeyDown={onKeyDown}
        className="sb-lp-card w-full max-w-[680px] overflow-auto rounded-[32px] bg-paper text-ink shadow-[0_40px_90px_rgba(0,0,0,.4)] max-sm:max-h-[calc(100dvh-24px)]"
      >
        <div className="flex items-center justify-between gap-4 bg-saffron px-4 py-2.5 sm:px-7 sm:py-5">
          <div className="flex flex-col gap-1">
            <span lang="hi" className="font-serif text-[20px] leading-[1.3] font-extrabold sm:text-[26px] sm:leading-[1.4]">जय श्री राम</span>
            <Wordmark size={24} tone="saffron" />
          </div>
          <button
            type="button"
            onClick={() => onChoose(current)}
            aria-label={t('app.audience.close')}
            className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink text-ink hover:bg-saffron-deep/20 sm:size-11"
          >
            <Icons.Close size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-3.5 p-4 sm:gap-6 sm:p-7">
          <h2 id="aud-title" className="m-0 flex flex-col gap-1.5">
            <span className="font-display text-[28px] leading-[1.1] font-bold sm:text-[46px]">{t('app.audience.title')}</span>
            <span className="text-[14px] text-ink-2 sm:text-[16px]">{t('app.audience.sub')}</span>
          </h2>

          <div role="radiogroup" aria-labelledby="aud-title" className="grid gap-2.5 sm:grid-cols-2 sm:gap-4">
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
                    'sb-lp-option relative flex flex-col gap-2 rounded-[20px] border-2 p-3.5 text-left sm:min-h-[200px] sm:gap-4 sm:rounded-[24px] sm:p-5',
                    on ? 'border-saffron bg-card' : 'border-line bg-paper hover:border-ink-2',
                  )}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className={cx('grid size-11 place-items-center rounded-2xl sm:size-14', id === 'neta' ? 'bg-[linear-gradient(140deg,#F07A1A,#B8470C)]' : 'bg-saffron-tint')}>
                      {ICON[id]}
                    </span>
                    <span aria-hidden="true" className={cx('grid size-7 shrink-0 place-items-center rounded-full', on ? 'bg-saffron text-ink' : 'border-2 border-line')}>
                      {on && <Icons.Check size={16} strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-display text-[26px] leading-[1.1] font-bold sm:text-[32px]">{t(`app.audience.${id}`)}</span>
                    <span className="text-[12px] font-semibold tracking-[.04em] text-saffron-deep uppercase sm:text-[13px]">{t(`app.audience.${id}Tag`)}</span>
                  </span>
                  <span className="sb-tall-only line-clamp-2 font-serif text-[14px] leading-[1.5] text-ink-2 sm:line-clamp-none sm:text-[15.5px] sm:leading-[1.6]">{t(`app.audience.${id}Body`)}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => onChoose(pending)}
            className="sb-btn inline-flex h-[52px] w-full items-center justify-center gap-3 rounded-full bg-ink pr-3 pl-6 font-display text-[20px] font-bold text-paper sm:h-[60px] sm:text-[22px]"
          >
            {t('app.audience.continue')}
            <span className="grid size-9 place-items-center rounded-full bg-saffron text-ink">
              <Icons.ArrowRight size={18} className="sb-arr" />
            </span>
          </button>
          <p className="m-0 text-center text-[13px] text-muted sm:text-[14px]">{t('app.audience.later')}</p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
