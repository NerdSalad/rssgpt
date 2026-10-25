import { Link } from 'react-router'
import { cx } from './util'

/** "RSS·GPT" with a saffron dot. `size` is a px number or any CSS length. */
export default function Wordmark({ size = 30, to, className, style, ...rest }) {
  const mark = (
    <span
      className={cx('inline-block whitespace-nowrap font-display font-bold leading-[.85] tracking-[-.01em]', className)}
      style={{ fontSize: typeof size === 'number' ? `${size}px` : size, ...style }}
      {...(to ? {} : rest)}
    >
      RSS<span className="text-saffron">·</span>GPT
    </span>
  )
  if (!to) return mark
  return (
    <Link to={to} aria-label="RSS-GPT" className="inline-flex min-h-11 items-center no-underline" {...rest}>
      {mark}
    </Link>
  )
}
