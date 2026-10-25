import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { STATES, STATE_NAMES } from '../data/indianStatesCities'
import { LEVELS, PARTY, roleLabel } from '../data/partyRoles'
import { QuestionCards } from '../components/app/Questions.jsx'
import usePreferences from '../components/app/usePreferences.js'
import { cx, Field, Icons, PillGroup, RollButton, Select, TextInput } from '../components/sb'
import './app.css'

// TODO(owner): the support address for role changes. Don't invent one.
const CONTACT_HREF = 'mailto:'

function splitDob(dob) {
  const [y = '', m = '', d = ''] = (dob || '').split('-')
  return { day: d ? String(+d) : '', month: m ? String(+m) : '', year: y }
}

function joinDob({ day, month, year }) {
  if (!day || !month || !/^\d{4}$/.test(year)) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function LockedRole({ user }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const role = roleLabel(user.role, lang, user.morchaPost)
  return (
    <div className="flex flex-col gap-3">
      <span className="text-[15px] font-semibold">{t('app.settings.partyRole')}</span>
      <div className="flex flex-wrap items-center gap-4 rounded-[24px] bg-ink p-5 text-dark-text">
        <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-ink ring-[1.5px] ring-dark-line">
          <img src={PARTY.symbol} alt="" width="32" height="32" className="size-8 object-contain" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="hd text-[24px]">{role || t('app.settings.noRole')}</span>
          <span className="text-[14px] text-dark-muted">{lang === 'hi' ? PARTY.hi : PARTY.en}</span>
        </div>
        <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-dark-line px-3 text-[13px] font-semibold">
          <Icons.Lock size={14} /> {t('app.settings.locked')}
        </span>
      </div>
      <p className="m-0 text-[14px] text-muted">
        {t('app.settings.lockedBody')}{' '}
        <a href={CONTACT_HREF} className="font-semibold text-saffron-deep underline underline-offset-4">{t('app.settings.contact')}</a>
      </p>
    </div>
  )
}

function ProfileTab() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { user, setUser } = useAuth()
  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    state: user?.state || '',
    city: user?.city || '',
    area: user?.area || '',
    ...splitDob(user?.dob),
  }))
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')

  const set = (k) => (e) => {
    const v = e.target.value
    setStatus('')
    setForm((f) => ({ ...f, [k]: v, ...(k === 'state' ? { city: '' } : {}) }))
  }

  const months = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long' })
    return Array.from({ length: 12 }, (_, i) => fmt.format(new Date(2000, i, 1)))
  }, [lang])

  const save = async (e) => {
    e.preventDefault()
    // State and city are what make a profile complete; saving one without the
    // other would send the user back to sign-up.
    if (!form.state || !form.city) {
      setStatus(t('app.settings.needPlace'))
      return
    }
    setSaving(true)
    setStatus('')
    try {
      const updated = await api.updateProfile({
        name: form.name.trim(),
        state: form.state,
        city: form.city,
        area: form.area.trim(),
        dob: joinDob(form),
      })
      setUser(updated)
      setStatus('saved')
    } catch (err) {
      setStatus(
        err?.code === 'network'
          ? t('common.errors.network')
          : err?.code && t(`common.errors.${err.code}`, { defaultValue: '' }) || t('common.errors.generic'),
      )
    } finally {
      setSaving(false)
    }
  }

  const optional = t('app.settings.optional')

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      <Field label={t('app.settings.name')}>
        {(id) => <TextInput id={id} value={form.name} onChange={set('name')} autoComplete="name" />}
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('app.settings.state')}>
          {(id) => (
            <Select id={id} value={form.state} onChange={set('state')}>
              <option value="">{t('app.settings.chooseState')}</option>
              {STATE_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('app.settings.city')}>
          {(id) => (
            <Select id={id} value={form.city} onChange={set('city')} disabled={!form.state}>
              <option value="">{t('app.settings.chooseCity')}</option>
              {(STATES[form.state] || []).map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          )}
        </Field>
      </div>

      <Field label={t('app.settings.area')} optional={optional}>
        {(id) => <TextInput id={id} value={form.area} onChange={set('area')} />}
      </Field>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 flex items-baseline gap-2 p-0 text-[15px] font-semibold">
          {t('app.settings.dob')} <span className="text-[13px] font-normal text-muted">{optional}</span>
        </legend>
        <div className="grid grid-cols-[1fr_2fr_1.3fr] gap-3">
          <Field label={<span className="text-[13px] font-medium text-muted">{t('app.settings.day')}</span>}>
            {(id) => <TextInput id={id} inputMode="numeric" maxLength={2} value={form.day} onChange={(e) => set('day')({ target: { value: e.target.value.replace(/\D/g, '') } })} placeholder="DD" />}
          </Field>
          <Field label={<span className="text-[13px] font-medium text-muted">{t('app.settings.month')}</span>}>
            {(id) => (
              <Select id={id} value={form.month} onChange={set('month')}>
                <option value="">—</option>
                {months.map((m, i) => <option key={i} value={String(i + 1)}>{m}</option>)}
              </Select>
            )}
          </Field>
          <Field label={<span className="text-[13px] font-medium text-muted">{t('app.settings.year')}</span>}>
            {(id) => <TextInput id={id} inputMode="numeric" maxLength={4} value={form.year} onChange={(e) => set('year')({ target: { value: e.target.value.replace(/\D/g, '') } })} placeholder="YYYY" />}
          </Field>
        </div>
      </fieldset>

      {user && <LockedRole user={user} />}

      <div className="flex flex-wrap items-center gap-4">
        <RollButton type="submit" loading={saving}>{t('app.settings.save')}</RollButton>
        <span aria-live="polite" className={cx('text-[15px] font-medium', status === 'saved' ? 'text-success' : 'text-critical')}>
          {status === 'saved' ? t('app.settings.saved') : status}
        </span>
      </div>
    </form>
  )
}

function PreferencesTab() {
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

  const section = (title, body, questions, offset = 0) =>
    questions.length > 0 && (
      <section className="flex flex-col gap-6 rounded-[24px] border-[1.5px] border-ink bg-card p-5 sm:p-7">
        <div className="flex flex-col gap-1">
          <h2 className="hd m-0 text-[28px]">{title}</h2>
          <p className="m-0 text-[15px] text-ink-2">{body}</p>
        </div>
        {questions.map((q, i) => (
          <QuestionCards key={q.id} question={q} index={offset + i + 1} value={draft[q.id] || q.def} onChange={set(q.id)} />
        ))}
      </section>
    )

  return (
    <form onSubmit={save} className="flex flex-col gap-6">
      <p className="m-0 max-w-xl text-[16px] text-ink-2">{t('app.prefs.intro')}</p>
      {section(t('app.prefs.partyTitle'), t('app.prefs.partyBody'), prefs.party)}
      {section(t('app.prefs.roleTitle', { group: groupName }), t('app.prefs.roleBody'), prefs.position)}
      <div className="flex flex-wrap items-center gap-4">
        <RollButton type="submit" loading={saving}>{t('app.prefs.save')}</RollButton>
        <span aria-live="polite" className={cx('text-[15px] font-medium', status === 'saved' ? 'text-success' : 'text-critical')}>
          {status === 'saved' ? t('app.prefs.saved') : status}
        </span>
      </div>
    </form>
  )
}

function LanguageTab() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const choose = (code) => {
    i18n.changeLanguage(code)
    api.updateProfile({ uiLang: code }).catch(() => {})
  }
  const card = (code, title, body) => {
    const on = lang === code
    return (
      <label
        className={cx(
          'app-lift flex cursor-pointer items-start gap-4 rounded-[24px] border-[1.5px] p-6',
          on ? 'border-ink bg-saffron-tint' : 'border-line bg-card hover:border-ink',
        )}
      >
        <input type="radio" name="ui-lang" value={code} checked={on} onChange={() => choose(code)} className="sr-only-sb" />
        <span aria-hidden="true" className={cx('mt-1 grid size-6 shrink-0 place-items-center rounded-full border-[1.5px]', on ? 'border-saffron bg-saffron text-ink' : 'border-ink-2')}>
          {on && <Icons.Check size={14} />}
        </span>
        <span lang={code} className="flex flex-col gap-1">
          <span className={cx('font-display text-[36px] leading-[1.1] font-bold', code === 'en' && 'uppercase')}>{title}</span>
          <span className="text-[15px] text-ink-2">{body}</span>
        </span>
      </label>
    )
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="hd m-0 text-[30px]">{t('app.settings.langTitle')}</h2>
        <p className="m-0 text-ink-2">{t('app.settings.langBody')}</p>
      </div>
      <div role="radiogroup" aria-label={t('app.settings.langTitle')} className="grid gap-4 sm:grid-cols-2">
        {card('en', 'English', t('app.settings.langEnBody'))}
        {card('hi', 'हिंदी', t('app.settings.langHiBody'))}
      </div>
    </div>
  )
}

function AccountsTab() {
  const { t } = useTranslation()
  // TODO(backend): list posting connections once the backend exposes them.
  return (
    <div className="flex flex-col gap-4">
      <h2 className="hd m-0 text-[30px]">{t('app.settings.accountsTitle')}</h2>
      <p className="m-0 max-w-lg rounded-[24px] border-[1.5px] border-dashed border-line p-6 text-[16px] text-ink-2">
        {t('app.settings.accountsEmpty')}
      </p>
    </div>
  )
}

const TABS = ['profile', 'preferences', 'language', 'accounts']

export default function Settings() {
  const { t } = useTranslation()
  // ?tab= so other screens (sign-up, /write) can link straight to a tab.
  const [params, setParams] = useSearchParams()
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'profile'
  const setTab = (k) => setParams(k === 'profile' ? {} : { tab: k }, { replace: true })
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pt-6 pb-12 sm:px-10 sm:pt-8">
      <h1 className="hd m-0 text-[clamp(48px,7vw,72px)]">{t('app.settings.title')}</h1>
      <div className="app-noscroll -mx-4 overflow-x-auto px-4">
        <PillGroup
          kind="tabs"
          label={t('app.settings.title')}
          value={tab}
          onChange={setTab}
          controls="settings-panel"
          size="md"
          options={TABS.map((k) => ({ value: k, label: t(`app.settings.tabs.${k}`) }))}
        />
      </div>
      <section id="settings-panel" role="tabpanel" aria-label={t(`app.settings.tabs.${tab}`)} className="flex flex-col">
        {tab === 'profile' && <ProfileTab />}
        {tab === 'preferences' && <PreferencesTab />}
        {tab === 'language' && <LanguageTab />}
        {tab === 'accounts' && <AccountsTab />}
      </section>
    </main>
  )
}
