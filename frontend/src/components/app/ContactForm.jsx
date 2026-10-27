import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../../api'
import { useAuth } from '../../auth/AuthContext.jsx'
import { STATES, STATE_NAMES } from '../../data/indianStatesCities'
import { errorText } from '../auth/utils'
import { cx, Field, Icons, PhoneInput, RollButton, Select, TextInput } from '../sb'

const HELP = ['writing', 'translation', 'socialMedia', 'design', 'engineering', 'ground', 'other']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^[6-9]\d{9}$/

const textareaCls =
  'min-h-36 w-full rounded-2xl border-[1.5px] border-line bg-card px-4 py-3 text-[17px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] duration-300 ' +
  'placeholder:text-muted focus:border-saffron focus:shadow-[0_0_0_4px_var(--color-saffron-tint)] aria-invalid:border-critical'

/**
 * One form for every way of reaching the team, emailed by the backend
 * (POST /contact). `kind`: 'contact' | 'join' | 'donate' | 'role_change'.
 * Join adds state, city and how they want to help; Donate adds an amount.
 * A signed-in user's name, phone and email are filled in.
 */
export default function ContactForm({ kind = 'contact', className }) {
  const { t } = useTranslation()
  const k = (key, o) => t(`app.contactForm.${key}`, o)
  const { user } = useAuth() || {}
  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    state: kind === 'join' ? user?.state || '' : '',
    city: kind === 'join' ? user?.city || '' : '',
    help: '',
    amount: '',
    message: '',
    website: '',
  }))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [sendError, setSendError] = useState('')
  const update = (patch) => setForm((f) => ({ ...f, ...patch }))
  const needsMessage = kind === 'contact' || kind === 'role_change'

  const validate = () => {
    const e = {}
    if (form.name.trim().length < 2) e.name = k('errName')
    if (form.phone && !PHONE_RE.test(form.phone)) e.phone = k('errPhone')
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) e.email = k('errEmail')
    if (!form.phone && !form.email.trim()) e.reach = k('errReach')
    if (needsMessage && form.message.trim().length < 10) e.message = k('errMessage')
    return e
  }

  const submit = async (ev) => {
    ev.preventDefault()
    setSendError('')
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const body = { kind, name: form.name.trim(), message: form.message.trim(), website: form.website || undefined }
      for (const f of ['phone', 'email', 'state', 'city', 'help', 'amount']) if (form[f].trim()) body[f] = form[f].trim()
      await api.sendContact(body)
      setSent(true)
    } catch (err) {
      setSendError(err?.status === 429 ? k('errTooMany') : errorText(t, err))
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <div role="status" className={cx('flex flex-col items-start gap-3 rounded-[24px] border-[1.5px] border-ink bg-card p-6 sm:p-8', className)}>
        <span className="grid size-12 place-items-center rounded-full bg-saffron text-ink">
          <Icons.Check size={24} />
        </span>
        <h2 className="hd m-0 text-[32px]">{k('sentTitle')}</h2>
        <p className="m-0 text-[17px] text-ink-2">{k(`sent.${kind}`)}</p>
      </div>
    )
  }

  const cities = form.state ? STATES[form.state] || [] : []

  return (
    <form onSubmit={submit} noValidate className={cx('relative flex flex-col gap-5 rounded-[24px] border-[1.5px] border-ink bg-card p-5 sm:p-8', className)}>
      <Field label={k('name')} error={errors.name}>
        {(id, d) => <TextInput id={id} aria-describedby={d} autoComplete="name" value={form.name} invalid={!!errors.name} onChange={(e) => update({ name: e.target.value })} />}
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={k('phone')} error={errors.phone}>
          {(id, d) => <PhoneInput id={id} aria-describedby={d} value={form.phone} invalid={!!errors.phone || !!errors.reach} onChange={(v) => update({ phone: v })} />}
        </Field>
        <Field label={k('email')} error={errors.email}>
          {(id, d) => <TextInput id={id} aria-describedby={d} type="email" autoComplete="email" inputMode="email" value={form.email} invalid={!!errors.email || !!errors.reach} onChange={(e) => update({ email: e.target.value })} />}
        </Field>
      </div>
      {errors.reach ? (
        <p role="alert" className="-mt-2 m-0 text-[14px] font-medium text-critical">{errors.reach}</p>
      ) : (
        <p className="-mt-2 m-0 text-[14px] text-muted">{k('reachHint')}</p>
      )}

      {kind === 'join' && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={k('state')} optional={k('optional')}>
              {(id) => (
                <Select id={id} value={form.state} onChange={(e) => update({ state: e.target.value, city: '' })}>
                  <option value="">{k('statePh')}</option>
                  {STATE_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              )}
            </Field>
            <Field label={k('city')} optional={k('optional')}>
              {(id) => (
                <Select id={id} value={form.city} disabled={!form.state} onChange={(e) => update({ city: e.target.value })}>
                  <option value="">{form.state ? k('cityPh') : k('cityFirst')}</option>
                  {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              )}
            </Field>
          </div>
          <Field label={k('help')} optional={k('optional')}>
            {(id) => (
              <Select id={id} value={form.help} onChange={(e) => update({ help: e.target.value })}>
                <option value="">{k('helpPh')}</option>
                {/* The email gets the English name, whatever the page language. */}
                {HELP.map((h) => <option key={h} value={t(`app.contactForm.helps.${h}`, { lng: 'en' })}>{k(`helps.${h}`)}</option>)}
              </Select>
            )}
          </Field>
        </>
      )}

      {kind === 'donate' && (
        <Field label={k('amount')} optional={k('optional')} hint={k('amountHint')}>
          {(id, d) => <TextInput id={id} aria-describedby={d} inputMode="numeric" value={form.amount} onChange={(e) => update({ amount: e.target.value })} placeholder="₹" />}
        </Field>
      )}

      <Field label={k(`message.${kind}`)} optional={needsMessage ? undefined : k('optional')} error={errors.message}>
        {(id, d) => (
          <textarea
            id={id}
            aria-describedby={d}
            aria-invalid={!!errors.message || undefined}
            maxLength={3000}
            value={form.message}
            onChange={(e) => update({ message: e.target.value })}
            className={textareaCls}
          />
        )}
      </Field>

      {/* Honeypot: hidden from people and screen readers; only bots fill it. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={form.website}
        onChange={(e) => update({ website: e.target.value })}
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />

      {sendError && <p role="alert" className="m-0 rounded-2xl bg-saffron-tint px-4 py-3 text-[15px] font-medium text-ink">{sendError}</p>}

      <RollButton type="submit" variant="accent" size="lg" loading={busy} className="self-start">
        {k(`submit.${kind}`)}
      </RollButton>
    </form>
  )
}
