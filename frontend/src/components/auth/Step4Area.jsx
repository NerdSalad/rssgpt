import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PARTY, roleLabel } from '../../data/partyRoles'
import { STATES, STATE_NAMES } from '../../data/indianStatesCities'
import { Field, RollButton, Select, TextInput, cx } from '../sb'
import { buildDob } from './utils'

const dobCls =
  'h-14 w-full rounded-2xl border-[1.5px] border-line bg-card px-3.5 text-center font-mono text-[18px] text-ink outline-none transition-[border-color,box-shadow] duration-300 ' +
  'placeholder:text-muted focus:border-saffron focus:shadow-[0_0_0_4px_var(--color-saffron-tint)] aria-invalid:border-critical'

/** Step 4: state, city, area, optional DOB, summary card, create account. */
export default function Step4Area({ form, update, onBack, onCreate, busy, error, headingRef }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [dobError, setDobError] = useState('')
  const [reqError, setReqError] = useState('')
  const cities = form.state ? STATES[form.state] || [] : []
  const months = t('auth.signup.s4.months')

  // `then` is where to go once the account exists: /write, or Preferences.
  const submit = (e, then = 'write') => {
    e.preventDefault()
    const dob = buildDob(form.dobD, form.dobM, form.dobY)
    setDobError(dob === null ? t('auth.signup.s4.dobInvalid') : '')
    setReqError(!form.state || !form.city ? t('auth.signup.s4.required') : '')
    if (dob === null || !form.state || !form.city) return
    onCreate({ dob, then })
  }

  const place = [form.city, form.state].filter(Boolean).join(', ')

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 ref={headingRef} tabIndex={-1} className="hd m-0 text-[52px] outline-none sm:text-[64px]">
          {t('auth.signup.s4.title')}
        </h1>
        <p className="bd m-0 text-[17px] text-ink-2">{t('auth.signup.s4.sub')}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('auth.signup.s4.state')}>
          {(id, d) => (
            <Select
              id={id}
              aria-describedby={d}
              required
              invalid={!!reqError && !form.state}
              value={form.state}
              onChange={(e) => update({ state: e.target.value, city: '' })}
            >
              <option value="">{t('auth.signup.s4.statePh')}</option>
              {STATE_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('auth.signup.s4.city')}>
          {(id, d) => (
            <Select
              id={id}
              aria-describedby={d}
              required
              disabled={!form.state}
              invalid={!!reqError && !!form.state && !form.city}
              value={form.city}
              onChange={(e) => update({ city: e.target.value })}
            >
              <option value="">{form.state ? t('auth.signup.s4.cityPh') : t('auth.signup.s4.cityFirst')}</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          )}
        </Field>
      </div>
      {reqError && <p role="alert" className="-mt-3 m-0 text-[14px] font-medium text-critical">{reqError}</p>}

      <Field label={t('auth.signup.s4.area')} optional={t('auth.signup.s4.optional')}>
        {(id) => (
          <TextInput
            id={id}
            autoComplete="address-level3"
            value={form.area}
            onChange={(e) => update({ area: e.target.value })}
            placeholder={t('auth.signup.s4.areaPh')}
          />
        )}
      </Field>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" aria-describedby={dobError ? 'dob-err' : undefined}>
        <legend className="mb-2 p-0 text-[15px] font-semibold text-ink">
          {t('auth.signup.s4.dob')} <span className="text-[13px] font-normal text-muted">{t('auth.signup.s4.optional')}</span>
        </legend>
        <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-3">
          <label className="flex flex-col gap-1 text-[13px] text-muted">
            {t('auth.signup.s4.day')}
            <input
              inputMode="numeric"
              autoComplete="bday-day"
              maxLength={2}
              placeholder={t('auth.signup.s4.dayPh')}
              value={form.dobD}
              aria-invalid={!!dobError || undefined}
              onChange={(e) => update({ dobD: e.target.value.replace(/\D/g, '').slice(0, 2) })}
              className={dobCls}
            />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-muted">
            {t('auth.signup.s4.month')}
            <Select
              autoComplete="bday-month"
              value={form.dobM}
              invalid={!!dobError}
              onChange={(e) => update({ dobM: e.target.value })}
              className={cx('px-3.5 font-body text-[16px]', !form.dobM && 'text-muted')}
            >
              <option value="">{t('auth.signup.s4.month')}</option>
              {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-muted">
            {t('auth.signup.s4.year')}
            <input
              inputMode="numeric"
              autoComplete="bday-year"
              maxLength={4}
              placeholder={t('auth.signup.s4.yearPh')}
              value={form.dobY}
              aria-invalid={!!dobError || undefined}
              onChange={(e) => update({ dobY: e.target.value.replace(/\D/g, '').slice(0, 4) })}
              className={dobCls}
            />
          </label>
        </div>
        {dobError && <p id="dob-err" role="alert" className="m-0 text-[14px] font-medium text-critical">{dobError}</p>}
      </fieldset>

      <div className="flex items-center gap-4 rounded-[20px] bg-ink px-5 py-4 text-dark-text">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-dark-line">
          <img src={PARTY.symbol} alt="" width="30" height="30" className="h-[30px] w-auto" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col leading-[1.35]">
          <strong className="text-[16px]">{roleLabel(form.role, lang, form.level === 'morcha' ? form.morchaPost : undefined)}</strong>
          <span className="text-[14px] text-dark-muted">
            {lang === 'hi' ? PARTY.hi : PARTY.en}
            {place && ` · ${place}`}
          </span>
        </div>
        <span className="hidden font-mono text-[12px] text-saffron sm:inline">{t('auth.signup.s4.profile')}</span>
      </div>

      {error && <p role="alert" className="m-0 rounded-2xl bg-saffron-tint px-4 py-3 text-[15px] font-medium text-ink">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <RollButton variant="secondary" arrow={false} onClick={onBack}>
          {t('common.back')}
        </RollButton>
        <RollButton type="submit" variant="accent" className="flex-1" loading={busy}>
          {t('auth.signup.s4.create')}
        </RollButton>
      </div>

      {/* Optional, never a step: creates the account, then opens Preferences. */}
      <button
        type="button"
        disabled={busy}
        onClick={(e) => submit(e, 'prefs')}
        className="min-h-11 self-center text-[15px] font-semibold text-saffron-deep underline underline-offset-4 hover:text-ink disabled:opacity-50"
      >
        {t('auth.signup.s4.fineTune')}
      </button>
    </form>
  )
}
