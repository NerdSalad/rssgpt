import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from './util'

/**
 * 6-box OTP entry (M16). Controlled: `value` is a digit string.
 * `status`: 'idle' | 'error' (shakes; bump `errorKey` to replay) | 'success'.
 */
export default function OtpInput({ value, onChange, onComplete, length = 6, status = 'idle', errorKey, disabled, autoFocus, describedBy }) {
  const { t } = useTranslation()
  const refs = useRef([])
  const row = useRef(null)
  const digits = Array.from({ length }, (_, i) => value[i] || '')

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus()
  }, [autoFocus])

  // Replay the shake on each wrong code by toggling the class, not by
  // remounting: a remount would drop focus as soon as the user types again.
  useEffect(() => {
    const el = row.current
    if (!el || status !== 'error') return
    el.classList.remove('sb-shake')
    void el.offsetWidth // restart the animation
    el.classList.add('sb-shake')
  }, [errorKey, status])

  const set = (next) => {
    const clean = next.replace(/\D/g, '').slice(0, length)
    onChange(clean)
    if (clean.length === length) onComplete?.(clean)
    return clean
  }

  const onInput = (i, e) => {
    const typed = e.target.value.replace(/\D/g, '')
    if (!typed) return
    // A paste or SMS autofill can land in any box: spread it from here.
    const next = (value.slice(0, i) + typed).slice(0, length)
    const clean = set(next)
    refs.current[Math.min(clean.length, length - 1)]?.focus()
  }

  const onKeyDown = (i, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (digits[i]) set(value.slice(0, i) + value.slice(i + 1))
      else if (i > 0) {
        set(value.slice(0, i - 1) + value.slice(i))
        refs.current[i - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    else if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus()
  }

  const onPaste = (e) => {
    e.preventDefault()
    const clean = set(e.clipboardData.getData('text'))
    refs.current[Math.min(clean.length, length - 1)]?.focus()
  }

  return (
    <div ref={row} className="flex gap-2 sm:gap-3" onAnimationEnd={(e) => e.target === e.currentTarget && e.currentTarget.classList.remove('sb-shake')}>
      {digits.map((d, i) => (
        <label key={i} className="relative min-w-0 flex-1">
          <span className="sr-only-sb">{t('common.digit', { n: i + 1 })}</span>
          <input
            ref={(el) => (refs.current[i] = el)}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            value={d}
            disabled={disabled}
            aria-invalid={status === 'error' || undefined}
            aria-describedby={describedBy}
            onChange={(e) => onInput(i, e)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={onPaste}
            onFocus={(e) => e.target.select()}
            className={cx(
              'h-[60px] w-full rounded-2xl border-2 text-center font-mono text-[26px] font-semibold caret-saffron outline-none transition-colors duration-300 sm:h-[68px] sm:text-[28px]',
              'focus:border-saffron focus:outline-4 focus:outline-offset-0 focus:outline-saffron-tint',
              status === 'success' ? 'border-success bg-success text-card'
                : status === 'error' ? 'border-critical bg-card text-ink'
                : d ? 'sb-otp-pop border-ink bg-ink text-paper'
                : 'border-line bg-card text-ink',
            )}
          />
        </label>
      ))}
    </div>
  )
}
