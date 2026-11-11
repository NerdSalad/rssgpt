import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'
import { roleLabel } from '../../data/partyRoles'

/** "Welcome, Krish" and the user's post in the party, on the ink rail. */
export default function Greeting({ compact = false }) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const first = user?.isGuest ? t('app.guest.name') : (user?.name || '').trim().split(/\s+/)[0]
  const role = roleLabel(user?.role, i18n.language, user?.morchaPost)
  if (!first && !role) return null
  const initial = (first || 'R').slice(0, 1).toUpperCase()
  return (
    <div className={compact ? 'flex items-center gap-2.5' : 'flex shrink-0 items-center gap-3 rounded-2xl border border-[rgba(243,238,228,.10)] bg-[rgba(243,238,228,.05)] p-3'}>
      <span aria-hidden="true" className={compact ? 'grid size-8 shrink-0 place-items-center rounded-full bg-[#F07A1A] font-display text-[16px] font-bold text-ink' : 'grid size-10 shrink-0 place-items-center rounded-full bg-[#F07A1A] font-display text-[19px] font-bold text-ink'}>
        {initial}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={compact ? 'truncate text-[15px] font-semibold' : 'truncate text-[16px] font-semibold'}>{first ? t('app.feed.welcome', { name: first }) : t('app.feed.welcomeAnon')}</span>
        {role && <span className="truncate text-[13.5px] text-[#F5C46A]">{role}</span>}
      </span>
    </div>
  )
}
