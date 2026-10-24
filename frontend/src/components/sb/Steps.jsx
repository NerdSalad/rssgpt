import { Check } from './Icons'
import { cx } from './util'

/** Signup left-panel step list (on ink). `current` is 1-based. */
export function StepRail({ steps, current, className }) {
  return (
    <ol className={cx('m-0 flex list-none flex-col gap-4 p-0', className)}>
      {steps.map((label, i) => {
        const n = i + 1
        const done = n < current
        const on = n === current
        return (
          <li key={n} className="flex items-center gap-4" aria-current={on ? 'step' : undefined}>
            <span
              className={cx(
                'grid size-10 shrink-0 place-items-center rounded-full font-mono text-[14px] font-semibold transition-colors duration-300',
                on && 'bg-saffron text-ink',
                done && 'bg-dark-text text-ink',
                !on && !done && 'border-[1.5px] border-dark-line text-dark-muted',
              )}
            >
              {done ? <Check size={18} /> : String(n).padStart(2, '0')}
            </span>
            <span className={cx('text-[18px]', on ? 'font-semibold text-dark-text' : 'text-dark-muted')}>{label}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** 6px progress segments: done = ink, current = saffron, future = line. */
export function ProgressSegments({ count = 4, current, tone = 'light', className, label }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={current}
      aria-label={label}
      className={cx('flex gap-1.5', className)}
    >
      {Array.from({ length: count }, (_, i) => {
        const n = i + 1
        const fill = n < current ? (tone === 'dark' ? 'var(--color-dark-text)' : 'var(--color-ink)') : n === current ? 'var(--color-saffron)' : null
        return (
          <span key={n} className={cx('relative h-1.5 flex-1 overflow-hidden rounded-full', tone === 'dark' ? 'bg-dark-line' : 'bg-line')}>
            <span
              className="absolute inset-0 origin-left rounded-full transition-transform duration-[320ms] ease-[var(--ease-out)]"
              style={{ background: fill || 'transparent', transform: `scaleX(${fill ? 1 : 0})` }}
            />
          </span>
        )
      })}
    </div>
  )
}
