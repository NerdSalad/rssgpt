import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { prefetchRoute, prefetchWhenIdle } from '../utils/prefetch'
import * as api from '../api'
import { useCustomize } from '../components/app/customize.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { cx, Icons, LangToggle, Wordmark } from '../components/sb'
import Popover, { menuItemCls } from '../components/app/Popover.jsx'
import { useGuestSignUp } from '../components/app/GuestLock.jsx'
import AudiencePopup from '../components/app/AudiencePopup.jsx'
import { peekAskAudience, readAudience, saveAudience, takeAskAudience } from '../components/app/audience.js'
import { useLoader } from '../components/sb/TransitionLoader.jsx'
import { showPhone } from '../utils/phone.js'
import SiteFooter from '../components/app/SiteFooter.jsx'
import '../pages/app.css'

const NAV = [
  { to: '/topics', key: 'topics', Icon: Icons.Spark },
  { to: '/write', key: 'write', Icon: Icons.Pen },
  { to: '/posts', key: 'posts', Icon: Icons.List },
  { to: '/schedule', key: 'schedule', Icon: Icons.Clock },
  { to: '/settings', key: 'settings', Icon: Icons.Gear },
]

/** A guest has no profile or settings of its own; the Scheduler shows only where it is open (admins, for now); Issues are for a neta only. */
function useNav(audience) {
  const { user } = useAuth()
  return NAV.filter((n) => !(n.key === 'settings' && user?.isGuest) && !(n.key === 'schedule' && !user?.canSchedule) && !(n.key === 'topics' && audience !== 'neta'))
}

/** Centred pill nav; the ink selection and its saffron dot slide between items (M14). */
function TopNav({ audience }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const NAV = useNav(audience)
  const refs = useRef([])
  const [ind, setInd] = useState(null)
  const idx = NAV.findIndex((n) => pathname.startsWith(n.to))

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[idx]
      setInd(el ? { x: el.offsetLeft, w: el.offsetWidth } : null)
    }
    measure()
    const ro = new ResizeObserver(measure)
    refs.current.forEach((el) => el && ro.observe(el))
    return () => ro.disconnect()
  }, [idx])

  return (
    <nav aria-label={t('app.nav.label')} className="relative hidden gap-1 rounded-full bg-paper-2 p-1 md:flex">
      {ind && (
        <span
          aria-hidden="true"
          className="app-nav-ind absolute top-1 bottom-1 left-0 rounded-full bg-ink"
          style={{ width: ind.w, transform: `translateX(${ind.x}px)` }}
        >
          <span className="absolute bottom-1 left-1/2 size-[5px] -translate-x-1/2 rounded-full bg-saffron" />
        </span>
      )}
      {NAV.map((n, i) => (
        <NavLink
          key={n.to}
          to={n.to}
          ref={(el) => (refs.current[i] = el)}
          onPointerEnter={() => prefetchRoute(n.to)}
          className={({ isActive }) =>
            cx(
              'relative z-[1] inline-flex min-h-10 items-center rounded-full px-5 text-[15px] no-underline transition-colors duration-300',
              isActive ? 'font-semibold text-paper' : 'font-medium text-ink-2 hover:text-ink',
            )
          }
        >
          {t(`app.nav.${n.key}`)}
        </NavLink>
      ))}
    </nav>
  )
}

/** Mobile bottom tab bar, above the safe-area inset. */
function TabBar({ audience }) {
  const { t } = useTranslation()
  const NAV = useNav(audience)
  // The page on screen may offer a "Customize" button (the feed's filters), second in the bar.
  const customize = useCustomize()
  const items = NAV.map(({ to, key, Icon }) => (
    <NavLink
      key={to}
      to={to}
      onPointerDown={() => prefetchRoute(to)}
      className={({ isActive }) =>
        cx(
          'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 text-[13px] leading-[1.4] no-underline',
          isActive ? 'font-bold text-ink' : 'font-medium text-ink-2',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className={cx('grid h-7 w-14 place-items-center rounded-full transition-colors duration-300', isActive && 'bg-saffron')}>
            <Icon size={20} />
          </span>
          {t(`app.nav.${key}`)}
        </>
      )}
    </NavLink>
  ))
  if (customize) {
    items.splice(1, 0,
      <button
        key="customize"
        type="button"
        onClick={customize.open}
        aria-haspopup="dialog"
        className="flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 text-[13px] leading-[1.4] font-medium text-ink-2"
      >
        <span className="relative grid h-7 w-14 place-items-center rounded-full border-[1.5px] border-ink text-ink">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
          </svg>
          {customize.active && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-card bg-[#F07A1A]" />}
        </span>
        {t('app.nav.customize')}
      </button>,
    )
  }
  return (
    <nav
      aria-label={t('app.nav.label')}
      className="app-tabbar fixed inset-x-0 bottom-0 z-30 flex border-t-[1.5px] border-ink bg-card px-3 pt-2 md:hidden"
    >
      {items}
    </nav>
  )
}

function AccountMenu({ onAudience }) {
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const guestSignUp = useGuestSignUp()
  const initial = user?.isGuest ? t('app.guest.initial') : (user?.name || user?.email || user?.phone || 'R').trim().slice(0, 1).toUpperCase()
  return (
    <Popover
      label={t('app.account')}
      triggerClassName="grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-saffron font-display text-[19px] font-bold text-ink"
      trigger={<span aria-hidden="true">{initial}</span>}
    >
      {(close) => (
        <>
          {/* Who is signed in, like Google's and GitHub's account menus. */}
          <div className="mb-1 flex items-center gap-3 border-b-[1.5px] border-ink/15 px-3 pb-3 pt-2">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-saffron font-display text-[17px] font-bold text-ink">{initial}</span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[15px] font-semibold text-ink">{user?.isGuest ? t('app.guest.name') : (user?.name || t('app.account'))}</span>
              {user?.isGuest && (
                <span className="mt-0.5 self-start rounded-full bg-saffron-tint px-2 py-0.5 text-[12px] font-semibold text-saffron-deep">{t('app.guest.badge')}</span>
              )}
              {!user?.isGuest && (user?.email || user?.phone) && (
                <span className="truncate text-[13px] text-muted">{user.email || showPhone(user.phone)}</span>
              )}
              {!user?.isGuest && user?.email && user?.phone && (
                <span className="truncate text-[13px] text-muted">{showPhone(user.phone)}</span>
              )}
            </span>
          </div>
          {onAudience && (
            <button type="button" role="menuitem" className={menuItemCls} onClick={() => { close(); onAudience() }}>
              <Icons.Refresh size={18} />
              {t('app.audience.menu')}
            </button>
          )}
          {user?.isGuest ? (
            <button type="button" role="menuitem" className={menuItemCls} onClick={() => { close(); guestSignUp() }}>
              <Icons.Pen size={18} />
              {t('app.guest.signUp')}
            </button>
          ) : (
            <>
              <Link role="menuitem" to="/settings" onClick={close} className={menuItemCls}>
                <Icons.Gear size={18} />
                {t('app.nav.settings')}
              </Link>
              {/* Everyone sees their own data and privacy choice; admins and viewers, the dashboard. */}
              <Link role="menuitem" to="/analytics" onClick={close} className={menuItemCls}>
                <Icons.List size={18} />
                {t('analytics.nav')}
              </Link>
            </>
          )}
          <button
            type="button"
            role="menuitem"
            className={menuItemCls}
            onClick={() => {
              close()
              signOut()
              navigate('/')
            }}
          >
            <Icons.ArrowLeft size={18} />
            {t('app.logout')}
          </button>
        </>
      )}
    </Popover>
  )
}

export default function AppLayout() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const loader = useLoader()
  // Neta or swayamsevak: asked after every sign-in, once the curtain lifts.
  // A guest's side is the door it came in by (not asked after sign-in); it
  // switches from the same menu, into this browser's guest on the other side.
  const [chosenAudience, setAudienceState] = useState(readAudience)
  const fixedAudience = user?.isGuest ? user.guestAudience || 'neta' : ''
  const audience = fixedAudience || chosenAudience
  const [asking, setAsking] = useState(false)
  // The other tabs' code, once the browser is idle: the first click on each opens at once.
  const navPaths = useNav(audience).map((n) => n.to).join(' ')
  useEffect(() => { prefetchWhenIdle(navPaths.split(' ')) }, [navPaths])
  const { pathname: path } = useLocation()
  // A swayamsevak has no Issues tab; an old link or bookmark goes to Write.
  useEffect(() => { if (audience !== 'neta' && path.startsWith('/topics')) navigate('/write', { replace: true }) }, [audience, path, navigate])
  useEffect(() => {
    // On the first app page only (Issues or Write): a new account answers its questions on /welcome first,
    // and the ask comes after the diya, as the news opens.
    if (loader.up || !/^\/(write|topics)/.test(path) || !peekAskAudience()) return
    takeAskAudience()
    if (!fixedAudience) setAsking(true)
  }, [loader.up, path, fixedAudience])
  const chooseAudience = useCallback(async (v) => {
    setAsking(false)
    saveAudience(v)
    if (fixedAudience && v !== fixedAudience) {
      // A guest: the other side is its own guest account (made once per browser).
      try {
        const res = await loader.run({ variant: 'page' }, () => api.guestLogin(v))
        setUser(res.user)
        navigate('/write')
      } catch (err) {
        window.alert(err?.status === 429 ? t('auth.guest.tooMany') : t('common.errors.generic'))
      }
    } else {
      setAudienceState(v)
    }
    window.scrollTo({ top: 0 })
  }, [fixedAudience, loader, setUser, navigate, t])
  const askAudience = useCallback(() => setAsking(true), [])

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b-[1.5px] border-ink bg-paper px-4 py-2 sm:h-[68px] sm:px-8 sm:py-0">
        <div className="flex flex-1 basis-0 items-center">
          <Wordmark to={audience === 'neta' ? '/topics' : '/write'} size="clamp(20px, 5.6vw, 28px)" />
        </div>
        <TopNav audience={audience} />
        <div className="flex flex-1 basis-0 items-center justify-end gap-2 sm:gap-3">
          <LangToggle />
          <AccountMenu onAudience={askAudience} />
        </div>
      </header>

      <div className="flex flex-1 flex-col">
        <Outlet context={{ audience, askAudience }} />
      </div>

      <SiteFooter className="mb-[calc(72px+max(10px,env(safe-area-inset-bottom)))] md:mb-0" />
      <TabBar audience={audience} />
      <AudiencePopup open={asking} current={audience} onChoose={chooseAudience} />
    </div>
  )
}
