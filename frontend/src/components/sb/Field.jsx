import { useId } from 'react'
import { cx } from './util'

const inputCls =
  'h-14 w-full rounded-2xl border-[1.5px] border-line bg-card px-4 text-[17px] text-ink outline-none transition-[border-color,box-shadow] duration-300 ' +
  'placeholder:text-muted focus:border-saffron focus:shadow-[0_0_0_4px_var(--color-saffron-tint)] disabled:bg-paper-2 disabled:text-muted ' +
  'aria-invalid:border-critical'

/** Labelled field wrapper. Renders its control via `children(id, describedBy)`. */
export function Field({ label, hint, error, optional, className, children }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errId = error ? `${id}-err` : undefined
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined
  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="flex items-baseline gap-2 text-[15px] font-semibold text-ink">
        {label}
        {optional && <span className="text-[13px] font-normal text-muted">{optional}</span>}
      </label>
      {children(id, describedBy)}
      {hint && !error && <p id={hintId} className="m-0 text-[14px] text-muted">{hint}</p>}
      {error && <p id={errId} role="alert" className="m-0 text-[14px] font-medium text-critical">{error}</p>}
    </div>
  )
}

export function TextInput({ className, invalid, ...rest }) {
  return <input aria-invalid={invalid || undefined} className={cx(inputCls, className)} {...rest} />
}

export function Select({ className, invalid, children, ...rest }) {
  return (
    <div className="relative">
      <select
        aria-invalid={invalid || undefined}
        className={cx(inputCls, 'appearance-none pr-11', className)}
        {...rest}
      >
        {children}
      </select>
      <svg aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
    </div>
  )
}

/** Indian mobile number with a fixed +91 prefix. `value` holds 10 digits. */
export function PhoneInput({ value, onChange, className, invalid, ...rest }) {
  return (
    <div
      className={cx(
        'flex h-14 items-center overflow-hidden rounded-2xl border-[1.5px] border-line bg-card transition-[border-color,box-shadow] duration-300',
        'focus-within:border-saffron focus-within:shadow-[0_0_0_4px_var(--color-saffron-tint)]',
        invalid && 'border-critical',
        className,
      )}
    >
      <span className="flex h-full items-center border-r-[1.5px] border-line px-4 font-mono text-[17px] font-semibold text-ink-2">+91</span>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={10}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))}
        className="h-full min-w-0 flex-1 bg-transparent px-4 font-mono text-[18px] tracking-[.06em] text-ink outline-none placeholder:text-muted placeholder:tracking-normal focus-visible:outline-none"
        {...rest}
      />
    </div>
  )
}

export function Checkbox({ checked, onChange, children, className, ...rest }) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-3 text-[15px] leading-snug', className)}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-saffron"
        {...rest}
      />
      <span>{children}</span>
    </label>
  )
}

/** "—— or ——" divider. */
export function OrDivider({ children, tone = 'light' }) {
  const line = tone === 'dark' ? 'bg-dark-line' : 'bg-line'
  return (
    <div className="flex items-center gap-4 text-[14px] text-muted" role="separator">
      <span className={cx('h-px flex-1', line)} />
      {children}
      <span className={cx('h-px flex-1', line)} />
    </div>
  )
}
