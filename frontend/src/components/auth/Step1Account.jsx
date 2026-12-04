import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import AuthSwitchLink from './AuthSwitchLink.jsx'
import GuestButton from './GuestButton.jsx'
import * as api from '../../api'
import { Checkbox, OrDivider, RollButton } from '../sb'
import ContactForm from './ContactForm'
import { authError, isValidEmail, isValidPhone } from './utils'
import AuthError from './AuthError'
import GoogleButton from './GoogleButton'
import DevSkipOtp from './DevSkipOtp'

// TODO(placeholder): real Terms and Privacy URLs.
const TERMS_URL = '/terms'
const PRIVACY_URL = '/privacy'

/** Step 1: Google, or phone/email + terms → send code. */
export default function Step1Account({ form, update, onSent, onGoogle, headingRef, loginHref }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [fieldError, setFieldError] = useState('')
  const [termsError, setTermsError] = useState('')
  const [error, setError] = useState(null)

  const value = form.method === 'phone' ? form.phone : form.email.trim()

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    const valid = form.method === 'phone' ? isValidPhone(value) : isValidEmail(value)
    setFieldError(valid ? '' : t(form.method === 'phone' ? 'auth.invalidPhone' : 'auth.invalidEmail'))
    setTermsError(form.terms ? '' : t('auth.signup.s1.termsRequired'))
    if (!valid || !form.terms) return
    setBusy(true)
    try {
      const res = await api.sendOtp({ channel: form.method, value, purpose: 'signup' })
      onSent({ sentAt: Date.now(), resendAfter: res?.resendAfter ?? 30, delivery: res?.delivery })
    } catch (err) {
      setError(authError(t, err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 ref={headingRef} tabIndex={-1} className="hd m-0 text-[52px] outline-none sm:text-[64px]">
          {t('auth.signup.s1.title')}
        </h1>
        <p className="bd m-0 text-[17px] text-ink-2">{t('auth.signup.s1.sub')}</p>
      </div>

      <GoogleButton mode="signup" onSuccess={onGoogle} onError={(err) => setError(authError(t, err))} />
      <OrDivider>
        <span className="font-mono text-[12px] uppercase">{t('common.or')}</span>
      </OrDivider>

      <ContactForm
        methodLabel={t('auth.signup.s1.methodLabel')}
        method={form.method}
        onMethod={(method) => {
          setFieldError('')
          update({ method })
        }}
        phone={form.phone}
        onPhone={(phone) => update({ phone })}
        email={form.email}
        onEmail={(email) => update({ email })}
        error={fieldError}
      />

      <div className="flex flex-col gap-2">
        <Checkbox checked={form.terms} onChange={(terms) => update({ terms })} aria-invalid={!!termsError || undefined} required>
          <Trans
            i18nKey="auth.signup.s1.terms"
            components={[
              <a key="terms" href={TERMS_URL} target="_blank" rel="noreferrer" className="font-semibold text-saffron-deep hover:text-ink" />,
              <a key="privacy" href={PRIVACY_URL} target="_blank" rel="noreferrer" className="font-semibold text-saffron-deep hover:text-ink" />,
            ]}
          />
        </Checkbox>
        {termsError && <p role="alert" className="m-0 text-[14px] font-medium text-critical">{termsError}</p>}
      </div>

      <AuthError error={error} contact={{ method: form.method, value }} />

      <RollButton type="submit" full loading={busy}>
        {t('auth.sendCode')}
      </RollButton>

      <AuthSwitchLink question={t('auth.signup.s1.haveAcc')} label={t('auth.signup.s1.logIn')} to={loginHref} />
      <GuestButton />
      {import.meta.env.DEV && <DevSkipOtp form={form} update={update} onVerified={onGoogle} />}
    </form>
  )
}
