import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'
import { cx } from '../sb'

const C = 2 * Math.PI * 9

/** "3 of 5 left today" with a small progress ring. `short` shows "3/5" only. */
export default function QuotaPill({ quota, short = false, className }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  // No cap, nothing to count down.
  if (!quota || quota.unlimited) return null
  const { remaining: n, limit } = quota
  const frac = limit ? n / limit : 0
  const full = t(user?.isGuest ? 'app.guest.quota' : 'app.quota', { n, limit })
  return (
    <span
      className={cx('inline-flex h-10 shrink-0 items-center gap-2 rounded-full border-[1.5px] border-ink pr-3.5 pl-2 font-mono text-[13px] font-medium whitespace-nowrap', className)}
      aria-label={full}
      title={full}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="var(--color-line)" strokeWidth="3" />
        <circle
          cx="12" cy="12" r="9" fill="none"
          stroke={n === 0 ? 'var(--color-critical)' : 'var(--color-saffron)'}
          strokeWidth="3" strokeLinecap="round"
          strokeDasharray={`${(C * frac).toFixed(1)} ${C.toFixed(1)}`}
          transform="rotate(-90 12 12)"
          style={{ transition: 'stroke-dasharray .6s var(--ease-out)' }}
        />
      </svg>
      <span aria-hidden="true">{short ? t('app.quotaShort', { n, limit }) : full}</span>
    </span>
  )
}
