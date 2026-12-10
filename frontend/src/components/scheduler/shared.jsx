// Small pieces the Scheduler's pages share: the step rail, toggle chips, times and dates in words.
import { useTranslation } from 'react-i18next'
import { cx, Icons } from '../sb'

/** A pill that toggles: ink when on. */
export function Chip({ on, onClick, children, className, ...rest }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-semibold transition-[background-color,color,border-color] duration-200',
        on ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Plan → choices → payment → live, as a row of numbered dots. */
export function StepRail({ step }) {
  const { t } = useTranslation()
  const steps = t('scheduler.steps')
  return (
    <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-[14px] sm:gap-3 sm:text-[15px]">
      {steps.map((label, i) => {
        const done = i < step
        const here = i === step
        return (
          <li key={label} aria-current={here ? 'step' : undefined} className={cx('flex items-center gap-2', here ? 'font-bold text-ink' : 'text-muted')}>
            {i > 0 && <span aria-hidden="true" className="hidden h-px w-6 bg-line sm:block" />}
            <span
              className={cx(
                'grid size-6 place-items-center rounded-full font-display text-[14px] font-bold',
                done ? 'bg-ink text-paper' : here ? 'bg-saffron text-ink' : 'border border-line',
              )}
            >
              {done ? <Icons.Check size={14} /> : i + 1}
            </span>
            <span className={cx(!here && 'hidden sm:inline')}>{label}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function Clock({ size = 20, className }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

export function ChatIcon({ size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M20.5 11.5a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.6A8.5 8.5 0 1 1 20.5 11.5Z" />
    </svg>
  )
}

export function MailIcon({ size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </svg>
  )
}

/** Section card on the form. */
export function Section({ n, title, hint, children }) {
  return (
    <section className="sched-rise flex flex-col gap-4 rounded-[24px] border-[1.5px] border-line bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="hd m-0 text-[28px]"><span className="text-saffron">{n}</span> · {title}</h2>
        {hint && <span className="text-[14px] text-muted">{hint}</span>}
      </div>
      {children}
    </section>
  )
}
