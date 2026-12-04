import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, prefersReducedMotion } from '../sb'

/**
 * The card and its "in detail" slides side by side, one in view at a time, swiped or moved with
 * the named buttons under them ("Headline", "Vistar se"), which say what each image is.
 * `slides` is a list of { key, label, node }; with one, there is nothing to move and no buttons.
 */
export default function SlideCarousel({ slides, className }) {
  const { t } = useTranslation()
  const track = useRef(null)
  const [at, setAt] = useState(0)
  const count = slides.length

  const stepOf = () => {
    const el = track.current
    const first = el?.children[0]
    if (!first) return 0
    return first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)
  }

  const onScroll = useCallback(() => {
    const step = stepOf()
    if (!step) return
    setAt(Math.min(count - 1, Math.max(0, Math.round(track.current.scrollLeft / step))))
  }, [count])

  // Slides that go away (the writer turned them off) leave the view on the card.
  useEffect(() => {
    if (at > count - 1) track.current?.scrollTo({ left: 0 })
  }, [at, count])

  const go = (n) => {
    const step = stepOf()
    if (!step) return
    track.current.scrollTo({ left: Math.max(0, Math.min(count - 1, n)) * step, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <div className={cx('flex flex-col gap-1.5 sm:gap-3', className)}>
      <div
        ref={track}
        onScroll={onScroll}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={t('app.image.slideCarousel')}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pr-2 pb-1 outline-none sm:pb-2 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1) }
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1) }
        }}
      >
        {slides.map((s) => (
          <div key={s.key} role="group" aria-roledescription="slide" aria-label={s.label} className="w-full shrink-0 snap-start" ref={s.ref}>
            {s.node}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div role="tablist" aria-label={t('app.image.slideCarousel')} className="mx-auto flex max-w-full gap-1 rounded-full border-[1.5px] border-ink bg-card p-1">
          {slides.map((s, i) => (
            <button
              key={s.key}
              type="button"
              role="tab"
              aria-selected={i === at}
              onClick={() => go(i)}
              className={cx(
                'min-h-9 min-w-0 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold transition-colors sm:min-h-10 sm:px-4 sm:text-[15px]',
                i === at ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-2',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
