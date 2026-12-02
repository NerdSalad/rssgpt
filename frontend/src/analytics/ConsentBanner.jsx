import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../components/sb'
import { getConsent, onConsent, setConsent } from './consent.js'

/** The two choices as switches: usage numbers, and Meta advertising (which needs the first). */
export function ConsentChoices({ value, onChange }) {
  const { t } = useTranslation()
  const row = (key, disabled = false) => (
    <label className={cx('flex items-start gap-3 rounded-[14px] bg-paper-2 p-3', disabled && 'opacity-60')}>
      <input
        type="checkbox"
        className="mt-1 size-5 shrink-0 accent-[#E2611C]"
        checked={Boolean(value[key])}
        disabled={disabled}
        onChange={(e) => onChange(key === 'analytics' ? { analytics: e.target.checked, ads: e.target.checked && value.ads } : { ...value, ads: e.target.checked })}
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-bold text-ink">{t(`analytics.consent.${key}`)}</span>
        <span className="text-[13.5px] leading-snug text-muted">{t(`analytics.consent.${key}Body`)}</span>
        {key === 'ads' && !value.analytics && <span className="text-[13px] text-muted">{t('analytics.consent.needsAnalytics')}</span>}
      </span>
    </label>
  )
  return (
    <div className="flex flex-col gap-2">
      {row('analytics')}
      {row('ads', !value.analytics)}
    </div>
  )
}

/** Shown once, until the visitor chooses. Nothing is tracked before then. */
export default function ConsentBanner() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(() => !getConsent().decided)
  const [custom, setCustom] = useState(false)
  const [value, setValue] = useState({ analytics: true, ads: false })
  useEffect(() => onConsent((c) => setOpen(!c.decided)), [])
  if (!open || import.meta.env.VITE_API_MOCK === 'true') return null
  const choose = (v) => { setConsent(v); setOpen(false) }
  return (
    <div role="dialog" aria-modal="false" aria-labelledby="consent-title" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-[560px] rounded-[20px] border-[1.5px] border-ink bg-card p-4 shadow-[0_18px_50px_-18px_rgba(21,18,14,.5)] sm:p-5">
      <h2 id="consent-title" className="m-0 text-[18px] font-bold text-ink">{t('analytics.consent.title')}</h2>
      <p className="mt-1.5 mb-3 text-[14.5px] leading-relaxed text-ink-2">{t('analytics.consent.body')}</p>
      {custom && <div className="mb-3"><ConsentChoices value={value} onChange={setValue} /></div>}
      <div className="flex flex-wrap gap-2">
        {custom ? (
          <button type="button" onClick={() => choose(value)} className="min-h-11 flex-1 rounded-full bg-ink px-4 text-[15px] font-semibold text-paper hover:bg-saffron-deep">
            {t('analytics.consent.save')}
          </button>
        ) : (
          <>
            <button type="button" onClick={() => choose({ analytics: true, ads: true })} className="min-h-11 flex-1 rounded-full bg-ink px-4 text-[15px] font-semibold text-paper hover:bg-saffron-deep">
              {t('analytics.consent.acceptAll')}
            </button>
            <button type="button" onClick={() => choose({ analytics: false, ads: false })} className="min-h-11 flex-1 rounded-full border-[1.5px] border-ink px-4 text-[15px] font-semibold text-ink hover:bg-paper-2">
              {t('analytics.consent.essential')}
            </button>
            <button type="button" onClick={() => setCustom(true)} className="min-h-11 px-2 text-[15px] font-semibold text-ink underline underline-offset-4">
              {t('analytics.consent.customize')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
