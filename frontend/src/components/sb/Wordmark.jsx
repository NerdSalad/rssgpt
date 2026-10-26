import { Link } from 'react-router'
import RssMark from '../brand/RssMark'
import { cx } from './util'

// Colours per background, from the logo kit (design/LOGO-IMPLEMENTATION.md §1).
const TONES = {
  paper: { mark: '#E2611C', sun: undefined, dot: 'text-saffron' },
  ink: { mark: '#F07A1A', sun: '#F5A524', dot: 'text-[#F07A1A]' },
  saffron: { mark: '#15120E', sun: undefined, dot: 'text-paper' },
}

/**
 * The RSS-GPT logo: the Surya Uday mark + "RSS·GPT". `size` is the text size
 * (px number or any CSS length); the mark is 1.3× it, so it scales with
 * clamp() sizes too. `tone` is the background it sits on: paper (default),
 * ink or saffron. `mark={false}` gives the bare wordmark; `compact` shows only
 * the mark on phones (tight headers). The text colour comes from `className` /
 * the surroundings.
 */
export default function Wordmark({ size = 30, to, tone = 'paper', mark = true, compact = false, className, style, ...rest }) {
  const tn = TONES[tone] || TONES.paper
  const logo = (
    <span
      className={cx(
        'inline-flex items-center whitespace-nowrap font-display font-bold leading-[.85] tracking-[-.01em]',
        mark && 'gap-[.24em]',
        compact && mark && 'max-sm:gap-0',
        className,
      )}
      style={{ fontSize: typeof size === 'number' ? `${size}px` : size, ...style }}
      {...(to ? {} : rest)}
    >
      {mark && <RssMark size="1.3em" color={tn.mark} sunColor={tn.sun} decorative className="shrink-0" />}
      <span className={cx(compact && mark && 'max-sm:sr-only')}>
        RSS<span className={tn.dot}>·</span>GPT
      </span>
    </span>
  )
  if (!to) return logo
  return (
    <Link to={to} aria-label="RSS-GPT" className="inline-flex min-h-11 items-center no-underline" {...rest}>
      {logo}
    </Link>
  )
}
