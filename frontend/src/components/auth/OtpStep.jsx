import { useEffect, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import * as api from '../../api'
import { OtpInput, RollButton } from '../sb'
import { authError, formatContact, retryAfter } from './utils'

const RING = 2 * Math.PI * 15

function useSecondsLeft(until) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!until || until <= Date.now()) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [until])
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * Enter-the-code view, shared by log in and sign-up step 2.
 * `meta` = { sentAt, resendAfter, delivery } from the last sendOtp.
 */
export default function OtpStep({ method, value, meta, onMeta, purpose, onVerified, onChange, onBack, headingRef, headingId }) {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('idle')
  const [errKey, setErrKey] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const resendAfter = meta?.resendAfter ?? 30
  const until = meta?.sentAt ? meta.sentAt + resendAfter * 1000 : 0
  const left = useSecondsLeft(until)
  const isCall = meta?.delivery === 'call'
  const to = formatContact(method, value)

  const verify = async (c = code) => {
    if (busy) return
    if (c.length < 6) {
      setError(t('auth.otp.incomplete'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await api.verifyOtp({ channel: method, value: method === 'email' ? value.trim() : value, code: c, purpose })
      setStatus('success')
      setTimeout(() => onVerified(res), 300)
    } catch (err) {
      setBusy(false)
      if (err?.code === 'invalid_otp') {
        setStatus('error')
        setErrKey((k) => k + 1)
        setError(t('auth.otp.wrong'))
      } else {
        // Expired or locked codes need a new one, not another try.
        if (err?.code === 'otp_expired' || err?.code === 'otp_locked') onMeta({ ...meta, sentAt: 0 })
        setError(authError(t, err).text)
      }
    }
  }

  const resend = async () => {
    setError('')
    setNotice('')
    try {
      const res = await api.sendOtp({ channel: method, value, purpose })
      onMeta({ sentAt: Date.now(), resendAfter: res?.resendAfter ?? resendAfter, delivery: res?.delivery ?? meta?.delivery })
      setNotice(t('auth.otp.resent'))
    } catch (err) {
      // The server's cooldown wins over ours: restart the countdown from what it says.
      const wait = retryAfter(err)
      if (wait) onMeta({ ...meta, sentAt: Date.now(), resendAfter: wait })
      setError(authError(t, err).text)
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        <h1 ref={headingRef} id={headingId} tabIndex={-1} className="hd m-0 text-[52px] outline-none sm:text-[64px]">
          {t('auth.otp.title')}
        </h1>
        <p className="bd m-0 text-[17px] text-ink-2">
          <Trans
            i18nKey={isCall ? 'auth.otp.calling' : 'auth.otp.sentTo'}
            values={{ to }}
            components={[<span key="to" className="font-mono font-semibold whitespace-nowrap text-ink" />]}
          />
          {' · '}
          <button type="button" onClick={onChange} className="min-h-11 rounded-full px-2 text-[17px] font-bold text-saffron-deep underline underline-offset-4 hover:bg-saffron-tint/50 hover:text-ink">
            {t('auth.otp.change')}
          </button>
        </p>
      </div>

      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="mb-3 p-0 text-[14px] font-semibold text-ink-2">{t('auth.otp.legend')}</legend>
        <OtpInput
          value={code}
          onChange={(v) => {
            setCode(v)
            if (status !== 'success') setStatus('idle')
            setError('')
          }}
          onComplete={verify}
          status={status}
          errorKey={errKey}
          disabled={status === 'success'}
          autoFocus
          describedBy={error ? 'otp-error' : undefined}
        />
        {error && <p id="otp-error" role="alert" className="m-0 text-[14px] font-medium text-critical">{error}</p>}
      </fieldset>

      <div className="flex min-h-11 items-center gap-3 text-[15px] text-muted" aria-live="polite">
        {left > 0 ? (
          <>
            <svg width="28" height="28" viewBox="0 0 36 36" aria-hidden="true" className="shrink-0">
              <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-line)" strokeWidth="4" />
              <circle
                className="auth-ring"
                cx="18" cy="18" r="15" fill="none" stroke="var(--color-saffron)" strokeWidth="4" strokeLinecap="round"
                strokeDasharray={`${(left / resendAfter) * RING} ${RING}`}
                transform="rotate(-90 18 18)"
              />
            </svg>
            <span>
              <Trans
                i18nKey={isCall ? 'auth.otp.callIn' : 'auth.otp.resendIn'}
                values={{ time: mmss(left) }}
                components={[<span key="t" className="font-mono font-semibold text-ink" />]}
              />
            </span>
          </>
        ) : (
          <button type="button" onClick={resend} className="inline-flex min-h-14 w-full items-center justify-center rounded-full border-[1.5px] border-ink bg-card px-6 text-[17px] font-semibold text-ink transition-colors hover:bg-ink hover:text-paper">
            {t(isCall ? 'auth.otp.callAgain' : 'auth.otp.resend')}
          </button>
        )}
        {notice && left > 0 && <span className="sr-only-sb">{notice}</span>}
      </div>

      <div className="flex flex-wrap gap-3">
        {onBack && (
          <RollButton variant="secondary" arrow={false} onClick={onBack}>
            {t('common.back')}
          </RollButton>
        )}
        <RollButton className="flex-1" loading={busy && status !== 'success'} disabled={status === 'success'} onClick={() => verify()}>
          {t('auth.otp.verify')}
        </RollButton>
      </div>
    </div>
  )
}
