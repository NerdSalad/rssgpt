import { Link } from 'react-router'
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

  if (to && !disabled) return <Link to={to} className={cls} {...rest}>{inner}</Link>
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
