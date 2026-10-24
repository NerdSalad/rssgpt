import { cx } from './util'

/**
 * Heading whose lines slide up out of masks on load (M2).
 * Lines come from i18n, not measurement, so Hindi wraps where we say.
 * `accent` is the index of the saffron line (default: last; null for none).
 */
export default function LineReveal({
  as: Tag = 'h1',
  lines,
  accent = lines.length - 1,
  accentClassName = 'text-saffron',
  step = 100,
  startDelay = 0,
  className,
  style,
  ...rest
}) {
  return (
    <Tag className={cx('hd', className)} style={style} {...rest}>
      {lines.map((line, i) => (
        <span key={i} className={cx('sb-line', i === accent && accentClassName)}>
          <span style={{ '--ln-delay': `${startDelay + i * step}ms` }}>{line}</span>
        </span>
      ))}
    </Tag>
  )
}
