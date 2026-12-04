import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import RssMark from '../brand/RssMark'
import { charCount, cx, PLATFORM_LIMITS, prefersReducedMotion } from './util'

function useCountUp(target, run) {
  const [n, setN] = useState(target)
  useEffect(() => {
    if (!run || prefersReducedMotion()) {
      setN(target)
      return
    }
    let raf
    const start = performance.now()
    const dur = 700
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur)
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    setN(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, run])
  return n
}

/**
 * Realistic post preview.
 * - `animateKey`: change it to replay the line-by-line arrival (M17) and the
 *   counter count-up, e.g. pass the generated post's id.
 * - `caret`: blinking caret after the text (landing demo).
 * - `compact`: smaller padding/type for lists.
 * - `headline`: optional bold first line.
 * - `fullText`: what is actually posted, when it differs from headline+text+tags;
 *   the character counter measures it.
 * - `children`: footer slot (actions).
 */
export default function PostCard({
  platform = 'x',
  text = '',
  headline = '',
  fullText,
  tags = [],
  sources = [],
  name,
  handle,
  caret = false,
  compact = false,
  animateKey,
  header,
  className,
  children,
}) {
  const { t } = useTranslation()
  const full = fullText || [headline, text, tags.join(' ')].filter(Boolean).join('\n\n')
  const limit = PLATFORM_LIMITS[platform]
  const count = useCountUp(charCount(full), animateKey !== undefined)
  const over = limit && charCount(full) > limit
  const paras = text.split(/\n+/).filter(Boolean)
  const platformName = t(`common.platforms.${platform}`)
  const displayName = name || t('common.yourName')

  return (
    <article className={cx('flex flex-col rounded-[20px] border border-line bg-card text-ink', compact ? 'gap-3 p-4' : 'gap-3 p-4 sm:gap-4 sm:p-6', className)}>
      <header className="flex items-center gap-3">
        <span aria-hidden="true" className={cx('grid shrink-0 place-items-center rounded-full bg-saffron font-display font-bold text-ink', compact ? 'size-9 text-[15px]' : 'size-11 text-[18px]')}>
          {displayName.replace(/[[\]]/g, '').slice(0, 1)}
        </span>
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate font-bold">{displayName}</span>
          <span className="truncate font-mono text-[12px] text-muted">
            {platformName}{handle ? ` · ${handle}` : ''}
          </span>
        </div>
        {header && <div className="ml-auto flex items-center gap-2">{header}</div>}
      </header>

      <div key={animateKey} className={cx('font-serif font-medium text-ink', compact ? 'text-[16px] leading-[1.75]' : 'text-[16.5px] leading-[1.6] sm:text-[23px] sm:leading-[1.95]')}>
        {headline && (
          <p
            className={cx('m-0 mb-3.5 font-bold whitespace-pre-line sm:mb-3', compact ? 'text-[17px]' : 'text-[19px] leading-[1.4] sm:text-[25px] sm:leading-[1.95]', animateKey !== undefined && 'sb-type')}
          >
            {headline}
          </p>
        )}
        {paras.map((p, i) => (
          <p
            key={i}
            className={cx('m-0 mb-2 last:mb-0 sm:mb-3', animateKey !== undefined && 'sb-type')}
            style={animateKey !== undefined ? { '--ty-delay': `${Math.min(i * 60, 1200)}ms` } : undefined}
          >
            {p}
            {i === paras.length - 1 && tags.length > 0 && (
              <>
                {' '}
                <span className="font-bold text-saffron-deep">{tags.join(' ')}</span>
              </>
            )}
            {i === paras.length - 1 && caret && <span className="sb-caret" aria-hidden="true" />}
          </p>
        ))}
      </div>

      {(sources.length > 0 || !compact) && (
        <footer className="flex flex-wrap items-center gap-2">
          {sources.map((s, i) => (
            <a
              key={i}
              href={s.url || undefined}
              target="_blank"
              rel="noreferrer noopener"
              className="rounded-full border border-line bg-paper px-3 py-1 text-[12px] text-ink-2 no-underline hover:border-ink"
            >
              {s.label}
            </a>
          ))}
          <span className={cx('ml-auto font-mono text-[12px]', over ? 'text-critical' : 'text-muted')} aria-live="polite">
            {limit ? `${count} / ${limit}` : t('common.noLimit')}
          </span>
          {/* Brand watermark: the outline "sutra" mark (logo kit).
              TODO(export): when post download/export is built, draw this mark into
              the exported image itself (canvas), not as an overlay on top of it. */}
          <RssMark size={20} variant="sutra" color="#B8470C" decorative className="shrink-0 opacity-80" />
        </footer>
      )}

      {children}
    </article>
  )
}
