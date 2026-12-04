import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, prefersReducedMotion } from '../sb'

const Chevron = ({ dir }) => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={dir === 'left' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
  </svg>
)

/**
 * The card and its "in detail" slides side by side, one in view at a time, swiped or moved with
 * the arrows; the dots under them show where you are (the same way as the carousel on AmbedkarGPT).
 * `slides` is a list of nodes of the same shape; with one, there is nothing to move and no controls.
 */
export default function SlideCarousel({ slides, className }) {
  const { t } = useTranslation()
  const track = useRef(null)
  const [at, setAt] = useState(0)
  const count = slides.length

  const onScroll = useCallback(() => {
    const el = track.current
    const first = el?.children[0]
    if (!first) return
    const step = first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)
    setAt(Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / step))))
  }, [count])

  // Slides that go away (the writer turned them off) leave the view on the card.
  useEffect(() => {
    if (at > count - 1) track.current?.scrollTo({ left: 0 })
  }, [at, count])

  const go = (n) => {
    const el = track.current
    const first = el?.children[0]
    if (!first) return
    const step = first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)
    el.scrollTo({ left: Math.max(0, Math.min(count - 1, n)) * step, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  const arrow = 'grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-card text-ink transition-colors hover:bg-paper-2 disabled:opacity-35 disabled:hover:bg-card'

  return (
    <div className={cx('flex flex-col gap-3', className)}>
      <div
        ref={track}
        onScroll={onScroll}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={t('app.image.slideCarousel')}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pr-2 pb-2 outline-none [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1) }
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1) }
        }}
      >
        {slides.map((s, i) => (
          <div
            key={s.key}
            role="group"
            aria-roledescription="slide"
            aria-label={t('app.image.slideOf', { n: i + 1, total: count })}
            className="w-full shrink-0 snap-start"
            ref={s.ref}
          >
            {s.node}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" className={arrow} onClick={() => go(at - 1)} disabled={at === 0} aria-label={t('app.image.slidePrev')}>
            <Chevron dir="left" />
          </button>
          <div className="flex items-center gap-2" role="tablist" aria-label={t('app.image.slideCarousel')}>
            {slides.map((s, i) => (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={i === at}
                aria-label={t('app.image.slideOf', { n: i + 1, total: count })}
                onClick={() => go(i)}
                className="grid h-6 min-w-4 place-items-center"
              >
                <span className={cx('block h-2 rounded-full transition-all', i === at ? 'w-6 bg-saffron' : 'w-2 bg-ink/30')} />
              </button>
            ))}
          </div>
          <button type="button" className={arrow} onClick={() => go(at + 1)} disabled={at === count - 1} aria-label={t('app.image.slideNext')}>
            <Chevron dir="right" />
          </button>
        </div>
      )}
    </div>
  )
}
