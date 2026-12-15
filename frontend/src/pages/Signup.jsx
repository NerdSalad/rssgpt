import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { homePath } from '../components/app/audience.js'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { SignupPanel } from '../components/auth/AuthPanels.jsx'
import { errorText } from '../components/auth/utils.js'
import OtpStep from '../components/auth/OtpStep.jsx'
import Step1Account from '../components/auth/Step1Account.jsx'
import StepDetails from '../components/auth/StepDetails.jsx'
import Step3Role from '../components/auth/Step3Role.jsx'
import Step4Area from '../components/auth/Step4Area.jsx'
import { Disclaimer, LangToggle, ProgressSegments, prefersReducedMotion } from '../components/sb'
import { useLoader } from '../components/sb/TransitionLoader.jsx'
import { LEVELS, PARTY, roleLabel } from '../data/partyRoles'
import './auth.css'

const STORE_KEY = 'rssgpt.signup'

const INITIAL = {
  method: 'phone',
  phone: '',
  email: '',
  terms: false,
  otpMeta: null,
  level: LEVELS[0].id,
  role: LEVELS[0].roles[0].id,
  morchaPost: 'adhyaksh',
  confirmed: false,
  state: '',
  city: '',
  area: '',
  dobD: '',
  dobM: '',
  dobY: '',
}

function loadForm() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY))
    return saved ? { ...INITIAL, ...saved } : INITIAL
  } catch {
    return INITIAL
  }
}

function saveForm(form) {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(form))
  } catch {
    // Storage blocked: Back still works within this page's state.
  }
}

function clearForm() {
  try {
    sessionStorage.removeItem(STORE_KEY)
  } catch {
    // Nothing to clear.
  }
}

/** /write, carrying a ?voice= or ?issue= picked on the landing page; with neither, the home page (hot issues for a neta). */
function writeDest(params) {
  const q = new URLSearchParams()
  for (const k of ['voice', 'issue']) if (params.get(k)) q.set(k, params.get(k))
  const s = q.toString()
  return s ? `/write?${s}` : homePath()
}

const hasDetails = (u) => Boolean(u?.name?.trim() && u?.phone && u?.email)

export default function Signup() {
  const { t, i18n } = useTranslation()
  const { user, ready, signIn, setUser } = useAuth()
  useEffect(() => {
    api.wake()
  }, [])
  const loader = useLoader()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const location = useLocation()
  // A contact carried over from log in ("no account yet") fills step 1.
  const [form, setForm] = useState(() => {
    const f = loadForm()
    const c = location.state?.contact
    if (!c?.value || f.phone || f.email) return f
    return { ...f, method: c.method, [c.method === 'email' ? 'email' : 'phone']: c.value }
  })
  const update = useCallback((patch) => setForm((f) => ({ ...f, ...patch })), [])
  useEffect(() => saveForm(form), [form])

  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const done = useRef(false)

  // Which step may be shown: steps 3–4 need a verified user, step 2 a sent code,
  // and a signed-in user with an unfinished profile always resumes at step 3.
  const requested = Math.min(5, Math.max(1, Number(params.get('step')) || 1))
  let step = requested
  if (ready) {
    if (user && step < 3) step = 3
    // Step 3 asks for name, phone and email; an account that has all three skips it.
    if (user && step === 3 && hasDetails(user)) step = 4
    // And none goes past it without them.
    if (user && step > 3 && !hasDetails(user)) step = 3
    else if (!user && step >= 3) step = 1
    else if (!user && step === 2 && !form.otpMeta) step = 1
  }

  const withStep = useCallback(
    (n) => {
      const p = new URLSearchParams(params)
      p.set('step', String(n))
      return p
    },
    [params],
  )
  const goTo = (n) => setParams(withStep(n))

  useEffect(() => {
    if (ready && step !== requested) setParams(withStep(step), { replace: true })
  }, [ready, step, requested, setParams, withStep])

  useEffect(() => {
    if (ready && user?.profileComplete && !done.current) navigate(writeDest(params), { replace: true })
  }, [ready, user, navigate, params])

  // Step transition (M15): fade the old step out, then slide the new one in.
  const [shown, setShown] = useState(step)
  const [phase, setPhase] = useState('in')
  const [dir, setDir] = useState('fwd')
  useEffect(() => {
    if (step === shown) return
    setDir(step > shown ? 'fwd' : 'back')
    if (prefersReducedMotion()) {
      setShown(step)
      return
    }
    setPhase('out')
    const id = setTimeout(() => {
      setShown(step)
      setPhase('in')
    }, 160)
    return () => clearTimeout(id)
  }, [step, shown])

  // Focus the new step's heading (not on first load).
  const headingRef = useRef(null)
  const firstShown = useRef(true)
  useEffect(() => {
    if (firstShown.current) {
      firstShown.current = false
      return
    }
    headingRef.current?.focus()
  }, [shown])

  const onSignedIn = (res) => {
    signIn(res)
    if (!res.user?.profileComplete) goTo(3)
  }

  const contactValue = form.method === 'phone' ? form.phone : form.email.trim()

  const create = async ({ dob }) => {
    setCreating(true)
    setCreateError('')
    try {
      const morchaPost = form.level === 'morcha' ? form.morchaPost : undefined
      const role = roleLabel(form.role, i18n.language, morchaPost)
      // The 'signup' curtain covers creating the account and warming /write.
      const u = await loader.run({ variant: 'signup', role }, async () => {
        const saved = await api.updateProfile({
          party: PARTY.id,
          level: form.level,
          role: form.role,
          morchaPost,
          state: form.state,
          city: form.city,
          area: form.area.trim() || undefined,
          dob: dob || undefined,
          uiLang: i18n.language,
        })
        await api.warmStories({ lang: i18n.language })
        return saved
      })
      done.current = true
      clearForm()
      setUser(u)
      // Straight to /write: the preference questions (/welcome) are left out for now.
      navigate(writeDest(params), { replace: true })
    } catch (err) {
      setCreateError(errorText(t, err))
      setCreating(false)
    }
  }

  let content = null
  if (ready) {
    if (shown === 1) {
      content = (
        <Step1Account
          form={form}
          update={update}
          headingRef={headingRef}
          loginHref="/login"
          onGoogle={onSignedIn}
          onSent={(otpMeta) => {
            update({ otpMeta })
            goTo(2)
          }}
        />
      )
    } else if (shown === 2) {
      content = (
        <OtpStep
          method={form.method}
          value={contactValue}
          meta={form.otpMeta}
          onMeta={(otpMeta) => update({ otpMeta })}
          purpose="signup"
          headingRef={headingRef}
          onVerified={onSignedIn}
          onChange={() => goTo(1)}
          onBack={() => goTo(1)}
        />
      )
    } else if (shown === 3) {
      content = <StepDetails user={user} headingRef={headingRef} onSaved={(u) => setUser(u)} />
    } else if (shown === 4) {
      content = <Step3Role form={form} update={update} headingRef={headingRef} onContinue={() => goTo(5)} />
    } else {
      content = (
        <Step4Area
          form={form}
          update={update}
          headingRef={headingRef}
          onBack={() => goTo(4)}
          onCreate={create}
          busy={creating}
          error={createError}
        />
      )
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink min-[900px]:flex-row">
      <SignupPanel step={step} method={form.method} />

      <main className="flex justify-center px-5 py-6 min-[900px]:flex-[60_1_0%] min-[900px]:px-10 min-[900px]:py-8">
        <div className="flex w-full max-w-[460px] flex-col">
          <div className="flex items-center justify-between gap-4">
            <div className="flex max-w-[240px] flex-1 flex-col gap-2">
              <span className="font-mono text-[13px] text-muted">{t('auth.signup.stepN', { n: step })}</span>
              <ProgressSegments count={5} current={step} className="max-[900px]:hidden" label={t('auth.signup.stepN', { n: step })} />
            </div>
            <LangToggle />
          </div>

          <div
            key={shown}
            className={`flex flex-1 flex-col justify-center py-10 auth-${phase}-${dir}`}
          >
            {content}
          </div>

          <Disclaimer className="rounded-[14px] border border-line bg-paper-2 px-4 py-3" />
        </div>
      </main>
    </div>
  )
}
