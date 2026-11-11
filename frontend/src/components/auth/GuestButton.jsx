import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../../api'
import { useAuth } from '../../auth/AuthContext.jsx'
import { PARTY } from '../../data/partyRoles'
import { useLoader } from '../sb/TransitionLoader.jsx'

/**
 * "Continue as a BJP guest": the news and up to five posts a day with no
 * account. The server makes (or gives back) this browser's guest account,
 * already a national spokesperson with the demo preferences; copy and share
 * stay for signed-up accounts.
 */
export default function GuestButton() {
  const { t, i18n } = useTranslation()
  const { signIn } = useAuth()
  const loader = useLoader()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const go = async () => {
    setError('')
    setBusy(true)
    try {
      const res = await api.guestLogin()
      await loader.run({ variant: 'page' }, () => api.getStories({ lang: i18n.language }).catch(() => null)).catch(() => {})
      signIn(res)
    } catch (err) {
      setError(err?.status === 429 ? t('auth.guest.tooMany') : t('common.errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className="group flex min-h-14 items-center gap-3 rounded-[18px] border-[1.5px] border-dashed border-saffron bg-saffron-tint/40 px-4 py-2.5 text-left transition-colors hover:border-solid hover:bg-saffron-tint disabled:opacity-60"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[linear-gradient(140deg,#F07A1A,#B8470C)]">
          <img src={PARTY.symbol} alt="" width="26" height="26" className="size-[26px] object-contain" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] leading-tight font-semibold text-ink">{t('auth.guest.button')}</span>
          <span className="text-[14px] text-ink-2">{t('auth.guest.note')}</span>
        </span>
        {busy ? (
          <span aria-hidden="true" className="sb-spin block size-5 shrink-0 rounded-full border-2 border-saffron border-r-transparent" />
        ) : (
          <span aria-hidden="true" className="shrink-0 text-[20px] text-saffron-deep transition-transform duration-200 group-hover:translate-x-1">→</span>
        )}
      </button>
      {error && <p role="alert" className="m-0 text-[14px] font-medium text-critical">{error}</p>}
    </div>
  )
}
