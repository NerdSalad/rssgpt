import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../../api'
import { useAuth } from '../../auth/AuthContext.jsx'
import { PARTY } from '../../data/partyRoles'
import { useLoader } from '../sb/TransitionLoader.jsx'

const Dhwaj = () => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 32 32">
    <path d="M8 3v27" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M9 4c5 1 9 3.5 15 4.5L17 12l7 3.5C18 17 13 15 9 15.5z" fill="#fff" />
  </svg>
)

/**
 * Continue as a guest, on one side: the BJP guest (party and opposition
 * news) or the swayamsevak guest (the Sangh's narratives). Each side is its
 * own ready-made account for this browser; neither can switch to the other,
 * and copy and share stay for signed-up accounts.
 */
function OneGuest({ audience }) {
  const { t, i18n } = useTranslation()
  const { signIn } = useAuth()
  const loader = useLoader()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const go = async () => {
    setError('')
    setBusy(true)
    try {
      const res = await api.guestLogin(audience)
      await loader.run({ variant: 'page' }, () => api.warmStories({ lang: i18n.language, audience })).catch(() => {})
      signIn(res)
    } catch (err) {
      setError(err?.code === 'guest_limit' ? t('auth.guest.tooMany') : t('common.errors.generic'))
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
          {audience === 'sangh' ? <Dhwaj /> : <img src={PARTY.symbol} alt="" width="26" height="26" className="size-[26px] object-contain" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[17px] leading-tight font-semibold text-ink">{t(audience === 'sangh' ? 'auth.guest.sanghButton' : 'auth.guest.button')}</span>
          <span className="text-[14px] text-ink-2">{t(audience === 'sangh' ? 'auth.guest.sanghNote' : 'auth.guest.note')}</span>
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

/** The two guest doors, BJP and swayamsevak. */
export default function GuestButton() {
  return (
    <div className="flex flex-col gap-2.5">
      <OneGuest audience="neta" />
      <OneGuest audience="sangh" />
    </div>
  )
}
