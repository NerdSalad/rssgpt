import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'
import { LEVELS } from '../../data/partyRoles'
import { cx, RollButton } from '../sb'
import { QuestionCards } from './Questions.jsx'
import usePreferences from './usePreferences.js'

/**
 * The preference questions (party + role group), defaults preselected, saved
 * as one answer set. Used by Settings → Preferences and by the welcome step
 * right after sign-up (`submitLabel`, `onSaved` to move on, `intro={false}`
 * when the page has its own). `buttonOnTop` also puts the save button in the
 * first card's header, so the welcome step can go on without scrolling.
 */
export default function PreferencesForm({ submitLabel, onSaved, intro = true, buttonOnTop = false }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { user } = useAuth()
  const prefs = usePreferences(user)
  const [draft, setDraft] = useState({})
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')

  // Start from what the server would use: saved answers, else the defaults.
  const answersKey = JSON.stringify(prefs.answers)
  useEffect(() => {
    setDraft(prefs.answers)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answersKey])

  const level = LEVELS.find((l) => l.group === prefs.group)
  const groupName = level ? (lang === 'hi' ? level.hi : level.en) : ''
  const set = (id) => (v) => {
    setStatus('')
    setDraft((d) => ({ ...d, [id]: v }))
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setStatus('')
    try {
      await prefs.save(draft)
      setStatus('saved')
      onSaved?.()
    } catch (err) {
      setStatus(err?.code === 'network' ? t('common.errors.network') : t('common.errors.generic'))
    } finally {
      setSaving(false)
    }
  }

  if (prefs.loading) return <p className="m-0 text-muted" role="status">{t('common.loading')}</p>
  if (prefs.error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="m-0 text-critical">{t('common.errors.generic')}</p>
        <RollButton variant="secondary" size="sm" arrow={false} onClick={prefs.reload}>{t('app.prefs.retry')}</RollButton>
      </div>
    )
  }

  const submit = <RollButton type="submit" loading={saving}>{submitLabel || t('app.prefs.save')}</RollButton>

  const section = (title, body, questions, aside = null, offset = 0) =>
    questions.length > 0 && (
      <section className="flex flex-col gap-6 rounded-[24px] border-[1.5px] border-ink bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="hd m-0 text-[28px]">{title}</h2>
            <p className="m-0 text-[15px] text-ink-2">{body}</p>
          </div>
          {aside}
        </div>
        {questions.map((q, i) => (
          <QuestionCards key={q.id} question={q} index={offset + i + 1} value={draft[q.id] || q.def} onChange={set(q.id)} />
        ))}
      </section>
    )

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      {intro && <p className="m-0 max-w-xl text-[16px] text-ink-2">{t('app.prefs.intro')}</p>}
      {/* Saves whatever is chosen below, changed or not, then moves on. */}
      {section(t('app.prefs.partyTitle'), t('app.prefs.partyBody'), prefs.party, buttonOnTop ? submit : null)}
      {section(t('app.prefs.roleTitle', { group: groupName }), t('app.prefs.roleBody'), prefs.position)}
      <div className="flex flex-wrap items-center gap-4">
        {submit}
        <span aria-live="polite" className={cx('text-[15px] font-medium', status === 'saved' ? 'text-success' : 'text-critical')}>
          {status === 'saved' ? t('app.prefs.saved') : status}
        </span>
      </div>
    </form>
  )
}
