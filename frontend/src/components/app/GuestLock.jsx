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
