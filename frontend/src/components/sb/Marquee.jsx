import { cx } from './util'

/**
 * Endless band (M4). `srText` (or `text`) is read once by screen readers; the two moving
 * copies are aria-hidden. Style the band with className (bg, colour, rotation).
 */
export default function Marquee({ text, srText, reverse = false, duration = 34, className, itemClassName, repeat = 2 }) {
  const chunk = Array.from({ length: repeat }, () => text).join(' ')
  return (
    <div className={cx('sb-mq-wrap overflow-hidden', className)}>
      <span className="sr-only-sb">{srText || text}</span>
      <div aria-hidden="true" className={cx('sb-mq', reverse && 'is-rev')} style={{ '--mq-dur': `${duration}s` }}>
        <span className={cx('whitespace-nowrap pr-6', itemClassName)}>{chunk}</span>
        <span className={cx('whitespace-nowrap pr-6', itemClassName)}>{chunk}</span>
      </div>
    </div>
  )
}
