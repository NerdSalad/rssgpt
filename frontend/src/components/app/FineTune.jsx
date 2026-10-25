import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cx } from '../sb'
import { QuestionSelect } from './Questions'

// The party questions worth changing for a single post: overall stance (q10),
// how to answer the opposition (q3) and energy (q5). The role's five follow.
const PARTY_PICKS = ['party_bjp_q10', 'party_bjp_q3', 'party_bjp_q5']

/**
 * "Fine-tune this post": per-post answers sent as profile_overrides.
 * `overrides` holds only values that differ from the saved answers.
 */
export default function FineTune({ prefs, overrides, onChange }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const questions = [
    ...PARTY_PICKS.map((id) => prefs.party.find((q) => q.id === id)).filter(Boolean),
    ...prefs.position,
  ]
  if (prefs.loading || prefs.error || questions.length === 0) return null

  const count = Object.keys(overrides).length
  const set = (q) => (v) => {
    const next = { ...overrides }
    if (v === prefs.answers[q.id]) delete next[q.id]
    else next[q.id] = v
    onChange(next)
  }

  return (
    <div className="flex flex-col gap-4 border-t-[1.5px] border-line pt-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center justify-between gap-3 text-left text-[15px] font-semibold"
      >
        <span className="flex items-center gap-2">
          {t('app.prefs.fineTune')}
          {count > 0 && (
            <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-saffron px-1.5 font-mono text-[12px] text-ink">
              {count}
            </span>
          )}
        </span>
        <span aria-hidden="true" className={cx('text-[20px] leading-none transition-transform duration-300', open && 'rotate-45')}>+</span>
      </button>
      {open && (
        <div id={panelId} className="flex flex-col gap-4">
          <p className="m-0 text-[14px] text-muted">{t('app.prefs.fineTuneBody')}</p>
          {questions.map((q) => (
            <QuestionSelect key={q.id} question={q} value={overrides[q.id] || prefs.answers[q.id]} saved={prefs.answers[q.id]} onChange={set(q)} />
          ))}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            {count > 0 && (
              <button type="button" onClick={() => onChange({})} className="min-h-11 text-[14px] font-semibold text-saffron-deep underline underline-offset-4">
                {t('app.prefs.reset')}
              </button>
            )}
            <Link to="/settings?tab=preferences" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-ink-2 underline underline-offset-4">
              {t('app.prefs.allPrefs')}
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
