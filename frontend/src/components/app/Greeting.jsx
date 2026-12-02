import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'
import { roleLabel } from '../../data/partyRoles'

/**
 * The greeting on the ink rail, on three lines: "Welcome,", the name in full, and the user's post
 * in the party. The badge is as tall as the three lines together (17 + 22 + 17 px is 56, so the
 * badge is 56; on a phone 14 + 20 + 14 is 48), so it neither looks small beside them nor sits
 * chopped. A long name has its own line and its type shrinks (down to 12 px) until all of it fits,
 * the line keeping its height, rather than being cut after "Welcome,".
 */
export default function Greeting({ compact = false }) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const name = user?.isGuest ? t('app.guest.name') : (user?.name || '').trim().replace(/\s+/g, ' ')
  const role = roleLabel(user?.role, i18n.language, user?.morchaPost)
  const full = name ? t('app.feed.helloName', { name }) : ''
  const nameRef = useRef(null)
  const max = compact ? 16 : 18
  useLayoutEffect(() => {
    const el = nameRef.current
    if (!el) return undefined
    const fit = () => {
      let s = max
      el.style.fontSize = `${s}px`
      while (el.scrollWidth > el.clientWidth + 0.5 && s > 12) {
        s -= 0.5
        el.style.fontSize = `${s}px`
      }
    }
    fit()
    // The room changes with the window (a phone turned), and the type with the language.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [full, max, i18n.language])
  if (!name && !role) return null
  const initial = (name || 'R').slice(0, 1).toUpperCase()
  return (
    <div className={compact ? 'flex items-center gap-3' : 'flex shrink-0 items-center gap-3.5 rounded-2xl border border-[rgba(243,238,228,.10)] bg-[rgba(243,238,228,.05)] p-3'}>
      <span aria-hidden="true" className={compact ? 'grid size-12 shrink-0 place-items-center rounded-full bg-[#F07A1A] font-display text-[22px] font-bold text-ink' : 'grid size-14 shrink-0 place-items-center rounded-full bg-[#F07A1A] font-display text-[26px] font-bold text-ink'}>
        {initial}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center">
        <span className={compact ? 'truncate text-[12px] leading-[14px] text-[#CFC4B4]' : 'truncate text-[14px] leading-[17px] text-[#CFC4B4]'}>{t('app.feed.hello')}</span>
        {full && <span ref={nameRef} title={full} className={compact ? 'block truncate text-[16px] leading-[20px] font-bold' : 'block truncate text-[18px] leading-[22px] font-bold'}>{full}</span>}
        {role && <span className={compact ? 'truncate text-[12px] leading-[14px] text-[#F5C46A]' : 'truncate text-[14px] leading-[17px] text-[#F5C46A]'}>{role}</span>}
      </span>
    </div>
  )
}
