import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { prefetchRoute } from '../../utils/prefetch'
import { ArrowRight } from './Icons'
import { cx } from './util'

const VARIANTS = {
  primary: 'bg-ink text-paper',
  accent: 'bg-saffron text-ink',
  secondary: 'bg-transparent text-ink border-[1.5px] border-ink hover:bg-paper-2',
  // Secondary on ink sections.
  ghost: 'bg-transparent text-dark-text border-[1.5px] border-dark-text hover:bg-dark-line',
}

const SIZES = {
  sm: 'h-11 px-5 text-[15px] gap-2',
  md: 'h-14 px-6 text-[17px] gap-3',
  lg: 'h-16 px-7 text-[19px] gap-3',
  xl: 'h-[68px] px-8 text-[21px] gap-3 sm:h-20 sm:px-11 sm:text-[25px] sm:gap-4',
}

/**
 * Pill button with rolling-text hover (M6).
 * Renders <Link> for `to`, <a> for `href`, otherwise <button>.
 * `arrow` defaults on for primary/accent: a 32px circle holding an arrow.
 */
export default function RollButton({
  variant = 'primary',
  size = 'md',
  to,
  href,
  loading = false,
  disabled,
  arrow,
  icon,
  full,
  className,
  children,
  ...rest
}) {
  // Set by a click on a link: the spinner and the top bar show until the next page is up
  // (this button unmounts then), or for at most 10 s if the click led nowhere.
  const [going, setGoing] = useState(false)
  useEffect(() => {
    if (!going) return undefined
    const id = setTimeout(() => setGoing(false), 10000)
    return () => clearTimeout(id)
  }, [going])
  const showArrow = arrow ?? (variant === 'primary' || variant === 'accent')
  const circle = variant === 'primary' ? 'bg-saffron text-ink' : variant === 'accent' ? 'bg-ink text-paper' : 'bg-ink text-paper'
  const cls = cx(
    'sb-btn inline-flex items-center justify-center rounded-full font-display font-semibold uppercase tracking-[.02em] no-underline select-none',
    'disabled:opacity-55 aria-disabled:opacity-55',
    VARIANTS[variant],
    SIZES[size],
    showArrow && 'pr-3',
    full && 'w-full',
    className,
  )

  const inner = (
    <>
      {icon}
      <span className="sb-roll">
        <span>{children}</span>
        <span aria-hidden="true">{children}</span>
      </span>
      {(showArrow || loading) && (
        <span className={cx('grid size-8 shrink-0 place-items-center rounded-full', circle)}>
          {loading ? (
            <span className="sb-spin block size-4 rounded-full border-2 border-current border-r-transparent" />
          ) : (
            <ArrowRight className="sb-arr" size={16} />
          )}
        </span>
      )}
    </>
  )

  if (to && !disabled) {
    const { onClick, onMouseEnter, onFocus, onTouchStart, ...linkRest } = rest
    const warm = (fn) => (e) => {
      prefetchRoute(to)
      fn?.(e)
    }
    return (
      <Link
        to={to}
        className={cx(cls, going && 'is-going')}
        aria-busy={going || undefined}
        onMouseEnter={warm(onMouseEnter)}
        onFocus={warm(onFocus)}
        onTouchStart={warm(onTouchStart)}
        onClick={(e) => {
          onClick?.(e)
          // A plain click: show at once that something is happening. The next page's code may
          // still be on its way, and the old page stays up until it arrives.
          if (!e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) setGoing(true)
        }}
        {...linkRest}
      >
        {going ? (
          <>
            {icon}
            <span className="sb-roll"><span>{children}</span><span aria-hidden="true">{children}</span></span>
            <span className={cx('grid size-8 shrink-0 place-items-center rounded-full', circle)}>
              <span className="sb-spin block size-4 rounded-full border-2 border-current border-r-transparent" />
            </span>
            {createPortal(<span className="sb-navbar" role="progressbar" aria-label="Loading" />, document.body)}
          </>
        ) : inner}
      </Link>
    )
  }
  if (href && !disabled) return <a href={href} className={cls} {...rest}>{inner}</a>
  return (
    <button
      type="button"
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {inner}
    </button>
  )
}
