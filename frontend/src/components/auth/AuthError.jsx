import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

/** An auth error with, when it helps, a link to the other flow. `error` = authError(). */
export default function AuthError({ error, contact }) {
  const { t } = useTranslation()
  if (!error?.text) return null
  const to = error.steer === 'signup' ? '/signup' : error.steer === 'login' ? '/login' : null
  return (
    <p role="alert" className="m-0 rounded-2xl bg-saffron-tint px-4 py-3 text-[15px] font-medium text-ink">
      {error.text}
      {to && (
        <>
          {' '}
          <Link to={to} state={contact ? { contact } : undefined} className="font-semibold text-saffron-deep underline underline-offset-2 hover:text-ink">
            {t(error.steer === 'signup' ? 'auth.steer.createInstead' : 'auth.steer.loginInstead')}
          </Link>
        </>
      )}
    </p>
  )
}
