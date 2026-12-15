import { Navigate, useSearchParams } from 'react-router'
import { homePath } from '../components/app/audience.js'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import GuestButton from '../components/auth/GuestButton.jsx'
import { Disclaimer, Icons, LangToggle, Wordmark } from '../components/sb'
import './auth.css'

/**
 * /start: every "Get started" lands here first. All four ways in are on the
 * one screen, phone included, with nothing to scroll for: a new account, a
 * log-in, and the two guests (BJP, swayamsevak).
 */
export default function Start() {
  const { t } = useTranslation()
  const { user, ready } = useAuth()
  const [params] = useSearchParams()
  if (ready && user) return <Navigate to={homePath(user)} replace />
  // A leader card on the landing page carries ?voice= on to the sign-up.
  const voice = params.get('voice')
  const signupTo = voice ? `/signup?voice=${encodeURIComponent(voice)}` : '/signup'

  const big = 'group flex min-h-[72px] items-center gap-4 rounded-[20px] border-[1.5px] px-5 py-3 text-left no-underline transition-colors'
  return (
    <main className="flex min-h-dvh flex-col bg-paper px-4 pt-5 pb-6 text-ink sm:px-8">
      <div className="flex items-center justify-between gap-3">
        <Wordmark to="/" size={28} />
        <LangToggle id="start-lang" />
      </div>

      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center gap-6 py-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="hd m-0 text-[clamp(40px,10vw,64px)] leading-[.95]">{t('auth.start.title')}</h1>
          <p className="m-0 text-[17px] text-ink-2">{t('auth.start.sub')}</p>
        </div>

        <div className="flex flex-col gap-3">
          <Link to={signupTo} className={`${big} border-ink bg-ink text-paper hover:bg-saffron-deep`}>
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-saffron text-ink"><Icons.Plus size={22} /></span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[19px] leading-tight font-bold">{t('auth.start.signup')}</span>
              <span className="text-[14px] text-dark-muted">{t('auth.start.signupNote')}</span>
            </span>
            <span aria-hidden="true" className="text-[22px] transition-transform group-hover:translate-x-1">→</span>
          </Link>
          <Link to="/login" className={`${big} border-ink bg-card text-ink hover:bg-paper-2`}>
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-paper-2"><Icons.ArrowRight size={22} /></span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[19px] leading-tight font-bold">{t('auth.start.login')}</span>
              <span className="text-[14px] text-ink-2">{t('auth.start.loginNote')}</span>
            </span>
            <span aria-hidden="true" className="text-[22px] transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </div>

        <div className="flex flex-col gap-2.5">
          <p className="m-0 flex items-center gap-3 font-mono text-[13px] font-semibold tracking-[.08em] text-muted uppercase">
            <span className="h-px flex-1 bg-line" />
            {t('auth.start.guestLabel')}
            <span className="h-px flex-1 bg-line" />
          </p>
          <GuestButton />
        </div>
      </div>

      <Disclaimer className="mx-auto max-w-[520px]" />
    </main>
  )
}
