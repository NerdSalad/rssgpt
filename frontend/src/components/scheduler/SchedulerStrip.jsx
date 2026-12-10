// A thin strip in the feed that points to the Scheduler, until the writer has one or closes it.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext.jsx'
import { getSchedule, guessRegion, priceOf } from '../../api/scheduler'
import { cx, Icons } from '../sb'

const KEY = 'rssgpt.schedStrip.closed'

function closed() {
  try { return localStorage.getItem(KEY) === '1' } catch { return false }
}

export default function SchedulerStrip({ className }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (closed() || !user?.canSchedule) return
    let alive = true
    getSchedule()
      .then((s) => alive && setShow(!s || !['active', 'paused', 'past_due'].includes(s.status)))
      .catch(() => alive && setShow(true))
    return () => { alive = false }
  }, [user])

  if (!show) return null
  const close = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* shows again next visit */ }
    setShow(false)
  }
  return (
    <div className={cx('sched-rise relative flex items-center gap-3 rounded-[18px] bg-ink py-2.5 pr-2 pl-3 text-paper', className)}>
      <Link to="/schedule" className="flex min-w-0 flex-1 items-center gap-3 text-paper no-underline">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-saffron text-ink"><Icons.Clock size={20} /></span>
        <span className="flex min-w-0 flex-col leading-tight">
          <b className="truncate font-display text-[18px]">{t('scheduler.strip.title')}</b>
          <span className="truncate text-[13px] text-dark-muted">{t('scheduler.strip.sub', { price: priceOf(guessRegion(), 'ek', 'week').label })}</span>
        </span>
        <span className="ml-auto hidden shrink-0 items-center gap-1 rounded-full bg-saffron px-3.5 py-1.5 text-[14px] font-semibold text-ink sm:inline-flex">
          {t('scheduler.strip.cta')} <Icons.ArrowRight size={15} />
        </span>
      </Link>
      <button type="button" onClick={close} aria-label={t('scheduler.strip.close')} className="grid size-11 shrink-0 place-items-center rounded-full text-dark-muted hover:text-paper">
        <Icons.Close size={18} />
      </button>
    </div>
  )
}
