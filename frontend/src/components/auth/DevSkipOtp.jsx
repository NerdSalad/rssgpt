import { useState } from 'react'
import * as api from '../../api'
import { isValidEmail, isValidPhone } from './utils'

/**
 * LOCAL TESTING ONLY. Gets past the OTP wall: sends the code, reads it from the dev server's
 * answer (the backend returns it only when AUTH_DEBUG_RETURN_OTP=true and APP_ENV=development,
 * which the Lambda never has) and verifies it, so the sign-up goes on to the name, role and
 * address steps. With no contact typed in it makes up a fresh test phone number.
 * The sign-up page shows it only in `npm run dev` (import.meta.env.DEV), never in a build.
 */
export default function DevSkipOtp({ form, update, onVerified }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const go = async () => {
    setError('')
    setBusy(true)
    try {
      const typed = form.method === 'phone' ? form.phone : form.email.trim()
      const ok = form.method === 'phone' ? isValidPhone(typed) : isValidEmail(typed)
      const method = ok ? form.method : 'phone'
      const value = ok ? typed : `9${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`
      if (!ok) update({ method: 'phone', phone: value })
      const sent = await api.sendOtp({ channel: method, value, purpose: 'signup' })
      if (!sent?.devOtp) {
        setError('The backend did not return the code. Put AUTH_DEBUG_RETURN_OTP=true in backend/.env and restart it.')
        return
      }
      onVerified(await api.verifyOtp({ channel: method, value, code: sent.devOtp, purpose: 'signup' }))
    } catch (err) {
      setError(err?.message || 'Could not skip the code.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-1 rounded-[14px] border-[1.5px] border-dashed border-ink/40 bg-paper-2 p-3">
      <button type="button" onClick={go} disabled={busy} className="min-h-11 rounded-full border-[1.5px] border-ink px-4 text-[15px] font-semibold text-ink hover:bg-card disabled:opacity-60">
        {busy ? 'Skipping…' : 'Skip OTP (local testing only)'}
      </button>
      <span className="text-[12px] text-muted">Only in npm run dev. Uses the number or email above, or makes up a test number.</span>
      {error && <span role="alert" className="text-[13px] font-medium text-critical">{error}</span>}
    </div>
  )
}
