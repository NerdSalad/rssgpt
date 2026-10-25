import { useLayoutEffect, useRef, useState } from 'react'
import { cx } from './util'

const SIZES = { sm: 'h-11 px-4 text-[15px]', md: 'h-12 px-5 text-[16px]' }

/** A single standalone pill (toggle chip). */
export function Pill({ selected, size = 'sm', tone = 'light', className, children, ...rest }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-full border-[1.5px] font-medium whitespace-nowrap transition-colors duration-300',
        SIZES[size],
        tone === 'dark'
          ? selected ? 'border-dark-text bg-dark-text text-ink' : 'border-dark-line text-dark-text hover:border-dark-muted'
          : selected ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/**
 * Single-choice pill group with a sliding selected background (M14).
 * `kind` "radio" (default) uses role=radiogroup; "tabs" uses role=tablist.
 * Arrow keys move the selection; only the selected pill is in the tab order.
 */
export default function PillGroup({
  options,
  value,
  onChange,
  label,
  kind = 'radio',
  size = 'sm',
  tone = 'light',
  track = true,
  className,
  controls,
}) {
  const refs = useRef([])
  const [ind, setInd] = useState(null)
  const idx = Math.max(0, options.findIndex((o) => o.value === value))

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[idx]
      if (el) setInd({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight })
    }
    measure()
    const ro = new ResizeObserver(measure)
    refs.current.forEach((el) => el && ro.observe(el))
    return () => ro.disconnect()
  }, [idx, options])

  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (step === undefined && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    let next = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : (idx + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  const isTabs = kind === 'tabs'
  const dark = tone === 'dark'

  return (
    <div
      role={isTabs ? 'tablist' : 'radiogroup'}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx(
        'relative inline-flex max-w-full items-center gap-1 rounded-full',
        track && (dark ? 'bg-dark-line p-1' : 'bg-paper-2 p-1'),
        className,
      )}
    >
      {ind && (
        <span
          aria-hidden="true"
          className={cx('sb-pill-ind absolute top-0 left-0 rounded-full', dark ? 'bg-dark-text' : 'bg-ink')}
          style={{ width: ind.w, height: ind.h, transform: `translate(${ind.x}px, ${ind.y}px)` }}
        />
      )}
      {options.map((o, i) => {
        const on = i === idx
        return (
          <button
            key={o.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role={isTabs ? 'tab' : 'radio'}
            aria-checked={isTabs ? undefined : on}
            aria-selected={isTabs ? on : undefined}
            aria-controls={isTabs ? controls : undefined}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cx(
              'relative z-[1] inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors duration-300',
              SIZES[size],
              on ? (dark ? 'text-ink' : 'text-paper') : dark ? 'text-dark-text' : 'text-ink',
              // Before the indicator is measured, paint the selection directly.
              on && !ind && (dark ? 'bg-dark-text' : 'bg-ink'),
            )}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
