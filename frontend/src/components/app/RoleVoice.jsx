import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { findRole, roleLabel } from '../../data/partyRoles'
import { cx } from '../sb'
import { QuestionSelect } from './Questions'

// Party questions worth changing for one post: overall stance (q10), how to
// answer the opposition (q3) and energy (q5).
const PARTY_PICKS = ['party_bjp_q10', 'party_bjp_q3', 'party_bjp_q5']
// What each of the five role questions controls, in order. Elected office's
// third question is about criticism rather than attacking the opposition.
const PARTS = ['opens', 'body', 'opposition', 'voice', 'ends']

/**
 * The voice a post is written in: set by the user's role, shaped by their five
 * role answers, shown open so they can be changed for this post. Changes are
 * sent as profile_overrides and never saved; Settings holds the saved answers.
 */
export default function RoleVoice({ user, prefs, overrides, onChange }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [moreOpen, setMoreOpen] = useState(false)
  const moreId = useId()

  const found = findRole(user?.role)
  const title = roleLabel(user?.role, lang, user?.morchaPost) || t('app.roleVoice.noRole')
  const level = found ? (lang === 'hi' ? found.level.hi : found.level.en) : ''

  const set = (q) => (v) => {
    const next = { ...overrides }
    if (v === prefs.answers[q.id]) delete next[q.id]
    else next[q.id] = v
    onChange(next)
  }
  const party = PARTY_PICKS.map((id) => prefs.party.find((q) => q.id === id)).filter(Boolean)
  const count = Object.keys(overrides).length
  const partyChanged = party.filter((q) => overrides[q.id]).length

  return (
    <section aria-labelledby="role-voice-h" className="flex flex-col gap-4">
      <div className="flex items-center gap-4 rounded-[20px] bg-ink p-4 text-dark-text">
        <img src="/party-symbols/bjp.png" alt="" width="44" height="44" className="size-11 shrink-0 rounded-full bg-dark-line object-contain p-2" />
        <div className="flex min-w-0 flex-col">
          <span id="role-voice-h" className="font-mono text-[11px] tracking-[.1em] text-dark-muted uppercase">{t('app.roleVoice.yours')}</span>
          <strong className="hd text-[22px] leading-tight">{title}</strong>
          <span className="text-[13px] text-dark-muted">{level ? `${level} · ` : ''}{t('app.roleVoice.setByRole')}</span>
        </div>
      </div>

      {prefs.loading && <p className="m-0 text-[14px] text-muted" role="status">{t('common.loading')}</p>}

      {!prefs.loading && prefs.position.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[14px] text-muted">{t('app.roleVoice.intro')}</p>
          {prefs.position.map((q, i) => (
            <QuestionSelect
              key={q.id}
              question={q}
              label={t(`app.roleVoice.parts.${prefs.group === 'Elected office' && i === 2 ? 'criticism' : PARTS[i]}`)}
              value={overrides[q.id] || prefs.answers[q.id]}
              saved={prefs.answers[q.id]}
              onChange={set(q)}
            />
          ))}
        </div>
      )}

      {party.length > 0 && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls={moreId}
            onClick={() => setMoreOpen((o) => !o)}
            className="flex min-h-11 items-center justify-between gap-3 text-left text-[14px] font-semibold text-ink-2"
          >
            <span className="flex items-center gap-2">
              {t('app.roleVoice.more')}
              {partyChanged > 0 && (
                <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-saffron px-1.5 font-mono text-[12px] text-ink">{partyChanged}</span>
              )}
            </span>
            <span aria-hidden="true" className={cx('text-[20px] leading-none transition-transform duration-300', moreOpen && 'rotate-45')}>+</span>
          </button>
          {moreOpen && (
            <div id={moreId} className="flex flex-col gap-3">
              {party.map((q) => (
                <QuestionSelect key={q.id} question={q} value={overrides[q.id] || prefs.answers[q.id]} saved={prefs.answers[q.id]} onChange={set(q)} />
              ))}
            </div>
          )}
        </div>
      )}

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
    </section>
  )
}
