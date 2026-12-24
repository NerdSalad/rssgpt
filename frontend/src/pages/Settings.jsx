import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { STATES, STATE_NAMES } from '../data/indianStatesCities'
import { LEVELS, MORCHA_POSTS, PARTY } from '../data/partyRoles'
import PreferencesForm from '../components/app/PreferencesForm.jsx'
import { cx, Field, Icons, PillGroup, RollButton, Select, TextInput } from '../components/sb'
import { switchLang } from '../i18n/switchLang'
import { showPhone } from '../utils/phone.js'
import './app.css'

function splitDob(dob) {
  const [y = '', m = '', d = ''] = (dob || '').split('-')
  return { day: d ? String(+d) : '', month: m ? String(+m) : '', year: y }
}

function joinDob({ day, month, year }) {
  if (!day || !month || !/^\d{4}$/.test(year)) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** The party (fixed) and the role, which can now change: level, post, morcha post. */
function RoleFields({ form, set }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const level = LEVELS.find((l) => l.id === form.level)
  const name = (x) => (lang === 'hi' ? x.hi : x.tr || x.en)
  return (
    <fieldset className="m-0 flex flex-col gap-4 border-0 p-0">
      <legend className="mb-3 p-0 text-[15px] font-semibold">{t('app.settings.partyRole')}</legend>
      <div className="flex items-center gap-4 rounded-[20px] bg-ink p-4 text-dark-text">
        <span className="grid size-11 shrink-0 place-items-center rounded-full ring-[1.5px] ring-dark-line">
          <img src={PARTY.symbol} alt="" width="28" height="28" className="size-7 object-contain" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="hd text-[20px]">{lang === 'hi' ? PARTY.hi : PARTY.en}</span>
          <span className="text-[13px] text-dark-muted">{t('app.settings.partyFixed')}</span>
        </span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('auth.signup.s3.level')}>
          {(id) => (
            <Select id={id} value={form.level} onChange={set('level')}>
              {!level && <option value="">—</option>}
              {LEVELS.map((l) => <option key={l.id} value={l.id}>{lang === 'hi' ? l.hi : l.en}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('auth.signup.s3.yourPost')}>
          {(id) => (
            <Select id={id} value={form.role} onChange={set('role')} disabled={!level}>
              {!form.role && <option value="">—</option>}
              {(level?.roles || []).map((r) => <option key={r.id} value={r.id}>{name(r)}</option>)}
            </Select>
          )}
        </Field>
        {form.level === 'morcha' && (
          <Field label={t('auth.signup.s3.morchaPost')}>
            {(id) => (
              <Select id={id} value={form.morchaPost} onChange={set('morchaPost')}>
                {MORCHA_POSTS.map((m) => <option key={m.id} value={m.id}>{name(m)}</option>)}
              </Select>
            )}
          </Field>
        )}
      </div>
      <p className="m-0 text-[14px] text-muted">{t('app.settings.roleBody')}</p>
    </fieldset>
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
    level: user?.level || '',
    role: user?.role || '',
    morchaPost: user?.morchaPost || 'adhyaksh',
    ...splitDob(user?.dob),
  }))
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')

  const set = (k) => (e) => {
    const v = e.target.value
    setStatus('')
    setForm((f) => ({
      ...f,
      [k]: v,
      ...(k === 'state' ? { city: '' } : {}),
      // A new level starts on its first post.
      ...(k === 'level' ? { role: LEVELS.find((l) => l.id === v)?.roles[0]?.id || '' } : {}),
    }))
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
        level: form.level || undefined,
        role: form.role || undefined,
        morchaPost: form.level === 'morcha' ? form.morchaPost : undefined,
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

      {/* The email and phone are how the account logs in; they are shown, not changed here (a change needs a code sent to it). */}
      <div className="flex flex-col gap-2">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('app.settings.email')}>
            {(id) => <TextInput id={id} value={user?.email || ''} placeholder={t('app.settings.notAdded')} readOnly className="cursor-default bg-paper-2 text-ink-2" />}
          </Field>
          <Field label={t('app.settings.phone')}>
            {(id) => <TextInput id={id} value={showPhone(user?.phone)} placeholder={t('app.settings.notAdded')} readOnly className="cursor-default bg-paper-2 text-ink-2" />}
          </Field>
        </div>
        <p className="m-0 flex items-center gap-1.5 text-[13px] text-muted"><Icons.Lock size={14} />{t('app.settings.loginNote')}</p>
      </div>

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

      <RoleFields form={form} set={set} />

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
  return <PreferencesForm />
}

function LanguageTab() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const choose = (code, from) => {
    switchLang(code, from)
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
        <input type="radio" name="ui-lang" value={code} checked={on} onChange={(e) => choose(code, e.currentTarget.closest('label'))} className="sr-only-sb" />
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
          // On a phone the four tabs share the width, so none is cut off.
          className="flex w-full sm:inline-flex sm:w-auto max-sm:[&>button]:flex-1 max-sm:[&>button]:px-2 max-sm:[&>button]:text-[14px]"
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
