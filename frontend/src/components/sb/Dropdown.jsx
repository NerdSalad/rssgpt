import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cx } from './util'

/**
 * A dropdown drawn by the app, not the browser: the system's own list sets its
 * own cramped font and a blue highlight that CSS cannot change. Roomy rows in
 * the body font, saffron on hover and for the choice, rounded and shadowed.
 *
 * `options`: [{ value, label }], or groups [{ group, options: [{ value, label }] }].
 * Keyboard: Enter / Space / Arrow keys open it; Arrow keys, Home and End move;
 * Enter picks; Escape or Tab closes. Typing a letter jumps to the next match.
 */
export default function Dropdown({
  value, onChange, options, placeholder = '', ariaLabel, disabled = false, className = '', buttonClassName = '',
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const rootRef = useRef(null)
  const listRef = useRef(null)
  const btnRef = useRef(null)
  const id = useId()

  // Flat list of choices, each knowing its group heading (shown once).
  const flat = useMemo(() => {
    const out = []
    for (const o of options || []) {
      if (o && Array.isArray(o.options)) o.options.forEach((x) => out.push({ ...x, group: o.group }))
      else if (o) out.push(o)
    }
    return out
  }, [options])
  const selected = flat.findIndex((o) => o.value === value)
  const label = selected >= 0 ? flat[selected].label : placeholder

  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  // Keep the active row in view.
  useEffect(() => {
    if (!open || active < 0) return
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openList = () => {
    if (disabled || !flat.length) return
    setActive(selected >= 0 ? selected : 0)
    setOpen(true)
  }
  const pick = (i) => {
    const o = flat[i]
    if (!o) return
    setOpen(false)
    btnRef.current?.focus()
    if (o.value !== value) onChange?.(o.value)
  }

  const onKey = (e) => {
    if (disabled) return
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openList() }
      return
    }
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (e.key === 'Tab') setOpen(false)
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(flat.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(flat.length - 1) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active) }
    else if (e.key.length === 1) {
      const k = e.key.toLowerCase()
      const n = flat.length
      for (let step = 1; step <= n; step++) {
        const i = (active + step) % n
        if (String(flat[i].label).toLowerCase().startsWith(k)) { setActive(i); break }
      }
    }
  }

  return (
    <div ref={rootRef} className={cx('relative min-w-0', className)}>
      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKey}
        className={cx(
          'flex h-12 w-full min-w-0 items-center justify-between gap-2 rounded-full border-[1.5px] border-ink bg-card px-4 text-left text-[16px] font-semibold text-ink outline-none transition-colors focus-visible:border-saffron disabled:opacity-50',
          open && 'border-saffron',
          buttonClassName,
        )}
      >
        <span className={cx('truncate', selected < 0 && 'font-medium text-muted')}>{label}</span>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={cx('shrink-0 transition-transform', open && 'rotate-180')}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 z-50 mt-2 max-h-[min(360px,60vh)] min-w-[220px] overflow-auto rounded-2xl border-[1.5px] border-line bg-card p-1.5 shadow-[0_18px_40px_-12px_rgba(21,18,14,0.35)]"
        >
          {flat.map((o, i) => (
            <li key={`${o.group || ''}:${o.value}`} role="presentation">
              {o.group && (i === 0 || flat[i - 1].group !== o.group) && (
                <p className="m-0 px-3 pt-3 pb-1 font-mono text-[11.5px] tracking-[.08em] text-muted uppercase">{o.group}</p>
              )}
              <div
                id={`${id}-${i}`}
                data-i={i}
                role="option"
                aria-selected={i === selected}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(i)}
                className={cx(
                  'flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-[16px] leading-snug font-medium tracking-[.005em] text-ink',
                  i === selected ? 'bg-saffron font-semibold text-white' : i === active && 'bg-saffron-tint',
                )}
              >
                <span>{o.label}</span>
                {i === selected && (
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
