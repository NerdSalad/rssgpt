import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../../api'
import { Field, PhoneInput, RollButton, TextInput } from '../sb'
import { errorText, isValidEmail, isValidPhone } from './utils'

/**
 * Step 3: the details every account must have. The name always (prefilled
 * from Google when there is one), plus whichever of phone and email the
 * account was not created with. All required.
 */
export default function StepDetails({ user, onSaved, headingRef }) {
  const { t } = useTranslation()
  const needPhone = !user?.phone
  const needEmail = !user?.email
  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    const next = {}
    if (name.trim().length < 2) next.name = t('auth.signup.details.nameRequired')
    if (needPhone && !isValidPhone(phone)) next.phone = t('auth.invalidPhone')
    if (needEmail && !isValidEmail(email)) next.email = t('auth.invalidEmail')
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      const saved = await api.updateProfile({
        name: name.trim(),
        phone: needPhone ? phone : undefined,
        email: needEmail ? email.trim().toLowerCase() : undefined,
      })
      onSaved(saved)
    } catch (err) {
      const msg = String(err?.message || '')
      if (err?.status === 409 && /phone/i.test(msg)) setErrors({ phone: t('auth.signup.details.phoneTaken') })
      else if (err?.status === 409 && /email/i.test(msg)) setErrors({ email: t('auth.signup.details.emailTaken') })
      else setError(errorText(t, err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 ref={headingRef} tabIndex={-1} className="hd m-0 text-[52px] outline-none sm:text-[64px]">
          {t('auth.signup.details.title')}
        </h1>
        <p className="bd m-0 text-[17px] text-ink-2">{t('auth.signup.details.sub')}</p>
      </div>

      <Field label={t('auth.signup.details.name')} error={errors.name}>
        {(id, describedBy) => (
          <TextInput
            id={id}
            autoComplete="name"
            aria-describedby={describedBy}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('auth.signup.details.namePh')}
            invalid={!!errors.name}
            required
          />
        )}
      </Field>

      {needPhone && (
        <Field label={t('auth.mobile')} error={errors.phone}>
          {(id, describedBy) => (
            <PhoneInput id={id} aria-describedby={describedBy} value={phone} onChange={setPhone} placeholder="98765 43210" invalid={!!errors.phone} required />
          )}
        </Field>
      )}

      {needEmail && (
        <Field label={t('auth.emailLabel')} error={errors.email}>
          {(id, describedBy) => (
            <TextInput
              id={id}
              type="email"
              autoComplete="email"
              inputMode="email"
              aria-describedby={describedBy}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.emailPh')}
              invalid={!!errors.email}
              required
            />
          )}
        </Field>
      )}

      {error && <p role="alert" className="m-0 text-[15px] font-medium text-critical">{error}</p>}

      <RollButton type="submit" full loading={busy}>
        {t('auth.signup.details.continue')}
      </RollButton>
    </form>
  )
}
