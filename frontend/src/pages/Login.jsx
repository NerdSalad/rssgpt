import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { LoginPanel } from '../components/auth/AuthPanels.jsx'
import ContactForm from '../components/auth/ContactForm.jsx'
import { authError, isValidEmail, isValidPhone } from '../components/auth/utils.js'
import AuthError from '../components/auth/AuthError.jsx'
import GoogleButton from '../components/auth/GoogleButton.jsx'
import AuthSwitchLink from '../components/auth/AuthSwitchLink.jsx'
import GuestButton from '../components/auth/GuestButton.jsx'
import { useLoader } from '../components/sb/TransitionLoader.jsx'
import { homePath, readAudience } from '../components/app/audience.js'
import OtpStep from '../components/auth/OtpStep.jsx'
import { Disclaimer, Field, LangToggle, OrDivider, RollButton, TextInput, Wordmark } from '../components/sb'
import './auth.css'

export default function Login() {
  const { t, i18n } = useTranslation()
  const { user, ready, signIn } = useAuth()
  useEffect(() => {
    api.wake()
  }, [])
  const loader = useLoader()
  const navigate = useNavigate()

  // A phone/email login goes into the app behind the diya ('welcome') curtain,
  // as sign-up does; a new number (sign-up continues) behind the short one.
  const signInViaCurtain = async (res) => {
    try {
      await loader.run({ variant: res?.user?.profileComplete ? 'welcome' : 'page' }, async () => {
        if (res?.user?.profileComplete) await api.warmStories({ lang: i18n.language, audience: readAudience() })
      })
    } finally {
      signIn(res)
    }
  }
  const location = useLocation()

  const [view, setView] = useState('contact') // 'contact' | 'otp' | 'password'
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')

  const passwordSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!identifier.trim() || !password) {
      setFieldError(t('auth.password.required'))
      return
    }
    setFieldError('')
    setBusy(true)
    try {
      const res = await api.passwordLogin({ identifier: identifier.trim(), password })
      await signInViaCurtain(res)
    } catch (err) {
      setError({ text: err?.status === 401 ? t('auth.password.wrong') : err?.status === 429 ? t('auth.password.tooMany') : authError(t, err).text, steer: null })
    } finally {
      setBusy(false)
    }
  }
  // A contact carried over from sign-up ("you already have an account").
  const carried = location.state?.contact
  const [method, setMethod] = useState(carried?.method || 'phone')
  const [phone, setPhone] = useState(carried?.method === 'phone' ? carried.value : '')
  const [email, setEmail] = useState(carried?.method === 'email' ? carried.value : '')
  const [meta, setMeta] = useState(null)
  // 'login', or 'signup' when the number/email has no account yet: logging in
  // with a new one creates the account, and the role step follows.
  const [purpose, setPurpose] = useState('login')
  const [busy, setBusy] = useState(false)
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState(null)
  const headingRef = useRef(null)
  const firstView = useRef(true)

  // Signed in (now or already): go on. Incomplete profiles finish sign-up first.
  useEffect(() => {
    if (!ready || !user) return
    const dest = user.profileComplete ? location.state?.from || homePath(user) : '/signup?step=3'
    navigate(dest, { replace: true })
  }, [ready, user, navigate, location.state])

  useEffect(() => {
    if (firstView.current) {
      firstView.current = false
      return
    }
    headingRef.current?.focus()
  }, [view])

  const value = method === 'phone' ? phone : email.trim()

  const send = async (e) => {
    e.preventDefault()
    setError(null)
    const valid = method === 'phone' ? isValidPhone(value) : isValidEmail(value)
    setFieldError(valid ? '' : t(method === 'phone' ? 'auth.invalidPhone' : 'auth.invalidEmail'))
    if (!valid) return
    setBusy(true)
    try {
      let res
      let used = 'login'
      try {
        res = await api.sendOtp({ channel: method, value, purpose: 'login' })
      } catch (err) {
        if (err?.code !== 'no_account') throw err
        // No account yet: sign them up with the same code flow instead of
        // sending them to start again on the sign-up page.
        used = 'signup'
        res = await api.sendOtp({ channel: method, value, purpose: 'signup' })
      }
      setPurpose(used)
      setMeta({ sentAt: Date.now(), resendAfter: res?.resendAfter ?? 30, delivery: res?.delivery })
      setView('otp')
    } catch (err) {
      setError(authError(t, err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink min-[900px]:flex-row">
      <LoginPanel />

      <main className="flex justify-center px-5 py-6 min-[900px]:flex-[45_1_0%] min-[900px]:px-10 min-[900px]:py-8">
        <div className="flex w-full max-w-[420px] flex-col">
          <div className="flex items-center justify-between gap-4">
            <Wordmark to="/" size={30} />
            <LangToggle />
          </div>

          <div key={view} className="auth-in-fwd flex flex-1 flex-col justify-center gap-6 py-10">
            {view === 'password' ? (
              <form onSubmit={passwordSubmit} noValidate className="flex flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <h1 ref={headingRef} tabIndex={-1} className="hd m-0 text-[56px] outline-none sm:text-[64px]">
                    {t('auth.login.title')}
                  </h1>
                  <p className="bd m-0 text-[17px] text-ink-2">{t('auth.password.sub')}</p>
                </div>
                <Field label={t('auth.password.identifier')}>
                  {(id) => (
                    <TextInput id={id} autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={t('auth.password.identifierPh')} />
                  )}
                </Field>
                <Field label={t('auth.password.label')} error={fieldError}>
                  {(id, describedBy) => (
                    <TextInput id={id} type="password" autoComplete="current-password" aria-describedby={describedBy} value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!fieldError} />
                  )}
                </Field>
                <AuthError error={error} contact={{ method, value }} />
                <RollButton type="submit" full loading={busy}>{t('auth.password.submit')}</RollButton>
                <button type="button" onClick={() => { setError(null); setFieldError(''); setView('contact') }} className="min-h-12 self-center rounded-full px-4 text-[17px] font-bold text-saffron-deep underline underline-offset-4 hover:bg-saffron-tint/50">
                  {t('auth.password.useCode')}
                </button>
              </form>
            ) : view === 'contact' ? (
              <form onSubmit={send} noValidate className="flex flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <h1 ref={headingRef} tabIndex={-1} className="hd m-0 text-[56px] outline-none sm:text-[64px]">
                    {t('auth.login.title')}
                  </h1>
                  <p className="bd m-0 text-[17px] text-ink-2">{t('auth.login.sub')}</p>
                </div>

                <GoogleButton mode="login" onSuccess={signIn} onError={(err) => setError(authError(t, err))} />
                <OrDivider>
                  <span className="font-mono text-[12px] uppercase">{t('common.or')}</span>
                </OrDivider>

                <ContactForm
                  methodLabel={t('auth.login.methodLabel')}
                  method={method}
                  onMethod={(m) => {
                    setFieldError('')
                    setMethod(m)
                  }}
                  phone={phone}
                  onPhone={setPhone}
                  email={email}
                  onEmail={setEmail}
                  error={fieldError}
                />

                <AuthError error={error} contact={{ method, value }} />

                <RollButton type="submit" full loading={busy}>
                  {t('auth.sendCode')}
                </RollButton>
                <button type="button" onClick={() => { setError(null); setFieldError(''); setView('password') }} className="min-h-12 self-center rounded-full px-4 text-[17px] font-bold text-saffron-deep underline underline-offset-4 hover:bg-saffron-tint/50">
                  {t('auth.password.use')}
                </button>

                <AuthSwitchLink question={t('auth.login.newHere')} label={t('auth.login.createAcc')} to="/signup" />
                <GuestButton />
              </form>
            ) : (
              <OtpStep
                method={method}
                value={value}
                meta={meta}
                onMeta={setMeta}
                purpose={purpose}
                headingRef={headingRef}
                onVerified={signInViaCurtain}
                onChange={() => setView('contact')}
                onBack={() => setView('contact')}
              />
            )}
          </div>

          <Disclaimer className="rounded-[14px] border border-line bg-paper-2 px-4 py-3" />
        </div>
      </main>
    </div>
  )
}
