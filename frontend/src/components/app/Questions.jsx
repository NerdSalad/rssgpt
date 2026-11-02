import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, Icons } from '../sb'

/** Label for an option in the UI language (the stored value stays English). */
export const optionLabel = (opt, lang) => (lang === 'hi' ? opt.hi : opt.en)

/**
 * One preference question as a radio group of option cards (Settings).
 * `value` is the English option; the default option carries a small marker.
 */
export function QuestionCards({ question, value, onChange, index }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const id = useId()
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (step === undefined) return
    e.preventDefault()
    const opts = question.options
    const i = Math.max(0, opts.findIndex((o) => o.value === value))
    const next = opts[(i + step + opts.length) % opts.length]
    onChange(next.value)
    e.currentTarget.querySelector(`[data-value="${CSS.escape(next.value)}"]`)?.focus()
  }

  return (
    <div className="flex flex-col gap-3">
      <p id={id} className="m-0 flex items-baseline gap-2 text-[16px] font-semibold leading-snug">
        {index != null && <span className="font-mono text-[12px] text-muted">{String(index).padStart(2, '0')}</span>}
        <span>
          {question.text[lang] || question.text.en}
          {question.required && <span className="ml-2 align-middle text-[12px] font-semibold text-saffron-deep">{t('app.prefs.required')}</span>}
        </span>
      </p>
      <div role="radiogroup" aria-labelledby={id} onKeyDown={onKeyDown} className="grid gap-2 sm:grid-cols-2">
        {question.options.map((opt) => {
          const on = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-value={opt.value}
              onClick={() => onChange(opt.value)}
              className={cx(
                'flex min-h-12 items-start gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-left text-[15px] leading-snug transition-colors duration-300',
                on ? 'border-saffron bg-saffron-tint' : 'border-line bg-card hover:border-ink',
              )}
            >
              <span
                aria-hidden="true"
                className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]', on ? 'border-saffron bg-saffron text-ink' : 'border-ink-2')}
              >
                {on && <Icons.Check size={12} />}
              </span>
              <span className="flex flex-col gap-0.5">
                {optionLabel(opt, lang)}
                {opt.value === question.def && (
                  <span className="font-mono text-[12.5px] tracking-[.04em] text-muted uppercase">{t('app.prefs.default')}</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Compact select for the /write fine-tune panel. Marks a value that differs from the saved one. */
export function QuestionSelect({ question, value, saved, onChange, label }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const id = useId()
  const changed = value !== saved
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} title={label ? question.text[lang] || question.text.en : undefined} className="flex items-baseline gap-2 text-[16px] font-semibold leading-snug text-ink-2">
        {label || question.text[lang] || question.text.en}
        {changed && (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-saffron-deep">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-saffron" />
            {t('app.prefs.thisPostOnly')}
          </span>
        )}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            'h-13 w-full appearance-none rounded-2xl border-[1.5px] bg-card pr-10 pl-4 text-[17px] text-ink outline-none focus:border-saffron focus:shadow-[0_0_0_4px_var(--color-saffron-tint)]',
            changed ? 'border-saffron' : 'border-line',
          )}
        >
          {question.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {optionLabel(opt, lang)}
              {opt.value === question.def ? ` (${t('app.prefs.default')})` : ''}
            </option>
          ))}
        </select>
        <svg aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
      </div>
    </div>
  )
}
