import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'
import { cx, RollButton } from '../sb'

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

/**
 * A guest's post can be read, not copied: no selecting, copying or the
 * context menu on it. Copy and share buttons are hidden too; this covers the
 * hand. (The server refuses publish, translate and refine on its own.)
 */
export const noCopy = {
  onCopy: (e) => e.preventDefault(),
  onCut: (e) => e.preventDefault(),
  onContextMenu: (e) => e.preventDefault(),
  onDragStart: (e) => e.preventDefault(),
  style: { userSelect: 'none', WebkitUserSelect: 'none' },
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

/** In place of share, copy, translate and refine under a guest's post. */
export function GuestPanel({ className }) {
  const { t } = useTranslation()
  const signUp = useGuestSignUp()
  return (
    <div className={cx('flex flex-col gap-3 rounded-[18px] border-[1.5px] border-dashed border-saffron bg-card p-5', className)}>
      <span className="font-mono text-[12.5px] font-semibold tracking-[.1em] text-saffron-deep uppercase">{t('app.guest.preview')}</span>
      <p className="m-0 text-[16px] leading-relaxed text-ink-2">{t('app.guest.previewBody')}</p>
      <RollButton onClick={signUp} full>{t('app.guest.useThis')}</RollButton>
    </div>
  )
}
