import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import * as api from '../api'
import i18n from '../i18n'
import { SIGNED_OUT_EVENT } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  // True after the user logs out on purpose: guarded pages then send them to
  // the landing page, not to log in (an expired session still goes to log in).
  const [loggedOut, setLoggedOut] = useState(false)

  useEffect(() => {
    if (!api.getToken()) {
      setReady(true)
      return
    }
    api.me()
      .then((u) => {
        if (!api.getToken()) return // signed out meanwhile (landing arrival)
        // The language saved on the account wins over this browser's.
        if (u?.uiLang && u.uiLang !== i18n.language) i18n.changeLanguage(u.uiLang)
        setUser(u)
      })
      .catch(() => api.logout())
      .finally(() => setReady(true))
  }, [])

  // A refresh that failed mid-session (see api/client.js) ends it here too.
  useEffect(() => {
    const onSignedOut = () => setUser(null)
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut)
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut)
  }, [])

  /** Call with the result of verifyOtp / googleLogin. */
  const signIn = useCallback(({ user }) => {
    if (user?.uiLang && user.uiLang !== i18n.language) i18n.changeLanguage(user.uiLang)
    setLoggedOut(false)
    setUser(user)
  }, [])
  /** `silent`: ended by arriving on the landing page, not by the logout button. */
  const signOut = useCallback(({ silent = false } = {}) => {
    api.logout()
    if (!silent) setLoggedOut(true)
    setUser(null)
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
