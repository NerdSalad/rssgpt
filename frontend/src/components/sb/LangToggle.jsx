import { useTranslation } from 'react-i18next'
import { switchLang } from '../../i18n/switchLang'
import { cx } from './util'

/** EN / हिं pill pair. Switches the UI language (remembered by i18n). */
export default function LangToggle({ tone = 'light', className, id }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const dark = tone === 'dark'
  const opt = (code, label, full) => {
    const on = lang === code
    return (
      <button
        type="button"
        lang={code}
        aria-pressed={on}
        aria-label={full}
        onClick={(e) => switchLang(code, e.currentTarget)}
        className={cx(
          'h-11 min-w-11 rounded-full px-3 text-[14px] font-semibold leading-none transition-colors duration-300',
          on ? (dark ? 'bg-dark-text text-ink' : 'bg-ink text-paper') : dark ? 'text-dark-text' : 'text-ink',
        )}
      >
        {label}
      </button>
    )
  }
  return (
    <div
      id={id}
      role="group"
      aria-label={t('common.langLabel')}
      className={cx('inline-flex shrink-0 items-center gap-0.5 rounded-full border-[1.5px]', dark ? 'border-dark-text' : 'border-ink', className)}
    >
      {opt('en', t('common.langEn'), 'English')}
      {opt('hi', t('common.langHi'), 'हिंदी')}
    </div>
  )
}
