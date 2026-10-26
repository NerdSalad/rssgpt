import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../../api'
import { Icons, cx } from '../sb'
import { useLoader } from '../sb/TransitionLoader.jsx'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const GSI_SRC = 'https://accounts.google.com/gsi/client'

let gsiPromise
function loadGsi() {
  gsiPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = GSI_SRC
    s.async = true
    s.onload = () => resolve(window.google)
    s.onerror = () => {
      gsiPromise = undefined
      reject(new Error('gsi'))
    }
    document.head.appendChild(s)
  })
  return gsiPromise
}

/**
 * "Continue with Google". With VITE_GOOGLE_CLIENT_ID set it renders Google's
 * own button (Google Identity Services) and sends the ID token to the backend;
 * without it our styled button signs in straight away in mock mode, and
 * explains that Google is unavailable against the real backend.
 * `onSuccess` gets the googleLogin result ({token, user}).
 */
export default function GoogleButton({ mode = 'login', onSuccess, onError }) {
  const { t, i18n } = useTranslation()
  const box = useRef(null)
  const [busy, setBusy] = useState(false)
  const [gsiFailed, setGsiFailed] = useState(false)
  const loader = useLoader()

  // The 'google' curtain goes up the moment Google hands back the credential,
  // before any API call, so there is never a blank page.
  const finish = async (credential) => {
    setBusy(true)
    try {
      const res = await loader.run({ variant: 'google' }, async () => {
        const r = await api.googleLogin({ credential })
        // An existing account goes on to /write: warm its feed. A new one goes
        // to sign-up step 3 (the caller routes it) behind the same curtain.
        if (r?.user?.profileComplete) await api.getStories({ lang: i18n.language }).catch(() => null)
        return r
      })
      onSuccess(res)
    } catch (err) {
      onError?.(err)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!CLIENT_ID) return
    let cancelled = false
    loadGsi()
      .then((google) => {
        if (cancelled || !box.current) return
        google.accounts.id.initialize({ client_id: CLIENT_ID, callback: (r) => finish(r.credential) })
        box.current.innerHTML = ''
        google.accounts.id.renderButton(box.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          width: Math.min(400, box.current.offsetWidth || 400),
          locale: i18n.language,
        })
      })
      .catch(() => !cancelled && setGsiFailed(true))
    return () => {
      cancelled = true
    }
    // finish/onSuccess are stable enough for a one-time GSI setup per language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, i18n.language])

  if (CLIENT_ID && !gsiFailed) {
    return <div ref={box} className="flex min-h-14 items-center justify-center" aria-busy={busy || undefined} />
  }

  return (
    <button
      type="button"
      // Mock mode signs in straight away. Against the real backend, without a
      // client id (or with Google's script blocked) there is no token to send.
      onClick={() => (api.USE_MOCK ? finish('mock') : onError?.({ code: 'google_off' }))}
      disabled={busy}
      aria-busy={busy || undefined}
      className={cx(
        'flex min-h-14 w-full items-center justify-center gap-3 rounded-full border-[1.5px] border-ink bg-transparent px-6 text-[16px] font-semibold text-ink transition-colors duration-300 hover:bg-paper-2',
        busy && 'opacity-60',
      )}
    >
      {busy ? <span className="sb-spin block size-5 rounded-full border-2 border-current border-r-transparent" /> : <Icons.GoogleG size={22} />}
      {t(mode === 'signup' ? 'auth.google.signup' : 'auth.google.login')}
    </button>
  )
}
