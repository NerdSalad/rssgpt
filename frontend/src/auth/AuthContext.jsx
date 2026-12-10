import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import * as api from '../api'
import i18n from '../i18n'
import { SIGNED_OUT_EVENT } from '../api/client'
import { markAskAudience } from '../components/app/audience.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  // True after the user logs out on purpose: guarded pages then send them to
  // the landing page, not to log in (an expired session still goes to log in).
  const [loggedOut, setLoggedOut] = useState(false)
  // Bumped by every sign-in and sign-out. The startup /auth/me check belongs to
  // the session it started with: once that is replaced (the landing page signs
  // out, then the visitor logs in), its late answer must not touch the new one.
  // On a cold backend it can take seconds, and log in waits for `ready`.
  const session = useRef(0)

  useEffect(() => {
    if (!api.getToken()) {
      setReady(true)
      return
    }
    const mine = session.current
    api.me()
      .then((u) => {
        if (session.current !== mine) return
        // The language saved on the account wins over this browser's.
        if (u?.uiLang && u.uiLang !== i18n.language) i18n.changeLanguage(u.uiLang)
        setUser(u)
      })
      .catch(() => session.current === mine && api.logout())
      .finally(() => session.current === mine && setReady(true))
  }, [])

  // A refresh that failed mid-session (see api/client.js) ends it here too.
  useEffect(() => {
    const onSignedOut = () => setUser(null)
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut)
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut)
  }, [])

  /** Call with the result of verifyOtp / googleLogin. */
  const signIn = useCallback(({ user }) => {
    session.current++
    // After the curtain: neta or swayamsevak? (AppLayout asks.)
    markAskAudience()
    if (user?.uiLang && user.uiLang !== i18n.language) i18n.changeLanguage(user.uiLang)
    setLoggedOut(false)
    setUser(user)
    setReady(true)
  }, [])
  /** `silent`: ended by arriving on the landing page, not by the logout button. */
  const signOut = useCallback(({ silent = false } = {}) => {
    session.current++
    api.logout()
    if (!silent) setLoggedOut(true)
    setUser(null)
    setReady(true)
  }, [])
  const refresh = useCallback(async () => {
    const u = await api.me()
    setUser(u)
    return u
  }, [])

  const value = useMemo(() => ({ user, ready, loggedOut, signIn, signOut, refresh, setUser }), [user, ready, loggedOut, signIn, signOut, refresh])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

/** Guards app routes: signed-out users go to /login, incomplete profiles finish signup. */
export function RequireAuth({ children }) {
  const { user, ready, loggedOut } = useAuth()
  const location = useLocation()
  if (!ready) return null
  if (!user && loggedOut) return <Navigate to="/" replace />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!user.profileComplete) return <Navigate to="/signup?step=3" replace />
  return children
}

/** A page a guest account has no use for (its profile is ready-made): back to the news. */
/** The Scheduler's pages: only for accounts it is open to (admins, while it is unfinished); anyone else goes to the feed. */
export function SchedulerOnly({ children }) {
  const { user } = useAuth()
  if (!user?.canSchedule) return <Navigate to="/write" replace />
  return children
}

export function NotForGuest({ children, to = '/write' }) {
  const { user } = useAuth()
  if (user?.isGuest) return <Navigate to={to} replace />
  return children
}
