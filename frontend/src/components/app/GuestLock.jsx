import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'

/** Signing up ends the guest session first, so sign-up starts clean. */
export function useGuestSignUp() {
  const { signOut } = useAuth()
  return () => {
    signOut({ silent: true })
    // A full load: an in-app navigate would race the sign-in guard, which
    // sends a page that just lost its session to /login.
    window.location.assign('/signup')
  }
}

/** Under the header, for the whole guest session. */
export function GuestStrip() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const signUp = useGuestSignUp()
  return (
    <div role="note" className="flex items-center justify-center gap-3 border-b-[1.5px] border-ink bg-saffron-tint px-4 py-1.5 text-center">
      <span className="min-w-0 truncate text-[14px] font-medium text-ink">
        <span className="font-bold">{t(user?.guestAudience === 'sangh' ? 'app.guest.stripSangh' : 'app.guest.strip')}</span>
        <span className="hidden sm:inline"> · {t('app.guest.stripNote')}</span>
      </span>
      <button type="button" onClick={signUp} className="inline-flex min-h-8 shrink-0 items-center rounded-full bg-ink px-3.5 text-[13px] font-semibold text-paper hover:bg-saffron-deep">
        {t('app.guest.signUp')}
      </button>
    </div>
  )
}
