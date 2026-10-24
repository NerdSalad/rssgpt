import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import * as api from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!api.getToken()) {
      setReady(true)
      return
    }
    api.me()
      .then(setUser)
      .catch(() => api.logout())
      .finally(() => setReady(true))
  }, [])

  /** Call with the result of verifyOtp / googleLogin. */
  const signIn = useCallback(({ user }) => setUser(user), [])
  const signOut = useCallback(() => {
    api.logout()
    setUser(null)
  }, [])
  const refresh = useCallback(async () => {
    const u = await api.me()
    setUser(u)
    return u
  }, [])

  const value = useMemo(() => ({ user, ready, signIn, signOut, refresh, setUser }), [user, ready, signIn, signOut, refresh])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

/** Guards app routes: signed-out users go to /login, incomplete profiles finish signup. */
export function RequireAuth({ children }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return null
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!user.profileComplete) return <Navigate to="/signup?step=3" replace />
  return children
}
