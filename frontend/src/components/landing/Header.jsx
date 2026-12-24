import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icons, LangToggle, RollButton, Wordmark, cx } from '../sb'
import AnchorLink from './AnchorLink'
import PlatformLogo from '../sb/PlatformLogo'
import { CONTACT_PHONE_DISPLAY, CONTACT_PHONE_WA } from '../../data/team'
import { prefetchWhenIdle } from '../../utils/prefetch'

// Anchor links. "How it works" shows only where there's room (xl and up).
const NAV = [
  { id: 'issues', key: 'issues' },
  // "Services" opens the voices section and its "Build your narrative" button.
  { id: 'voices', key: 'warroom' },
  { id: 'team', key: 'team' },
  { id: 'faq', key: 'faq' },
  { id: 'how', key: 'how', wide: true },
]

export default function Header() {
  const { t } = useTranslation()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)
  const toggleRef = useRef(null)

  // The pages "Start writing" leads to load while the visitor reads, so the click has no wait.
  useEffect(() => {
    prefetchWhenIdle(['/start', '/signup', '/login'])
  }, [])

  // Past the top the bar becomes a compact dark pill. It always stays on screen.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 64)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Menu: Escape closes, focus moves in and stays out of the page behind it, which doesn't scroll.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    // The menu is for small screens only: widening the window past it closes it.
    const wide = window.matchMedia('(min-width: 1024px)')
    const onWide = () => setOpen(false)
    const behind = []
    for (let el = menuRef.current?.nextElementSibling; el; el = el.nextElementSibling) behind.push(el)
    behind.forEach((el) => { el.inert = true })
    wide.addEventListener('change', onWide)
    document.addEventListener('keydown', onKey)
    document.documentElement.style.overflow = 'hidden'
    menuRef.current?.querySelector('a')?.focus()
    return () => {
      behind.forEach((el) => { el.inert = false })
      wide.removeEventListener('change', onWide)
      document.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = ''
    }
  }, [open])

  // Light text on the dark pill, and over the open menu.
  const dark = scrolled || open

  return (
    <>
      <header
        className={cx(
          'lp-header sticky top-0 z-30 flex h-[76px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-[clamp(16px,4vw,48px)] lg:grid lg:grid-cols-[1fr_auto_1fr]',
          scrolled && 'is-scrolled',
          dark ? 'text-dark-text' : 'text-ink',
        )}
      >
        <span className="lp-header-logo flex justify-self-start">
          <Wordmark size="clamp(24px, 8.2vw, 32px)" to="/" tone={dark ? 'ink' : 'paper'} />
        </span>

        <nav aria-label={t('landing.nav.main')} className="hidden items-center gap-5 text-[16px] xl:gap-7 font-medium lg:flex">
          {NAV.map((n) => (
            <AnchorLink key={n.id} id={n.id} className={cx('sb-ul py-2', n.wide && 'hidden xl:inline')}>
              {t(`landing.nav.${n.key}`)}
            </AnchorLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 justify-self-end">
          {/* The RSS-GPT number: full on wide screens, the WhatsApp mark on smaller ones; the narrowest phones have it in the menu. */}
          <a
            href={CONTACT_PHONE_WA}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('landing.nav.whatsapp')}: ${CONTACT_PHONE_DISPLAY}`}
            className={cx('lp-ctl inline-flex items-center justify-center gap-2 rounded-full px-3 text-[15px] font-semibold whitespace-nowrap no-underline max-[359px]:hidden min-[1600px]:px-4', dark && 'is-dark')}
          >
            <PlatformLogo platform="whatsapp" size={18} className={dark ? 'text-[#25D366]' : 'text-[#1FA855]'} />
            <span className="hidden font-mono text-[14px] tracking-[.02em] min-[1600px]:inline">{CONTACT_PHONE_DISPLAY}</span>
          </a>
          <LangToggle id="site-lang-toggle" tone={dark ? 'dark' : 'light'} className={cx('lp-ctl', dark && 'is-dark')} />
          {/* Wrapped: RollButton's own inline-flex would override `hidden`. */}
          <span className="hidden sm:contents">
            <RollButton to="/start" size="sm" variant={dark ? 'accent' : 'primary'} className="whitespace-nowrap">
              {t('landing.nav.start')}
            </RollButton>
          </span>
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={open}
            aria-controls="lp-menu"
            aria-label={t(open ? 'landing.nav.closeMenu' : 'landing.nav.openMenu')}
            onClick={() => setOpen((o) => !o)}
            className={cx('lp-ctl grid place-items-center rounded-full lg:hidden', dark && 'is-dark')}
          >
            {open ? <Icons.Close size={20} /> : <Icons.Menu size={20} />}
          </button>
        </div>
      </header>

      <div
        id="lp-menu"
        ref={menuRef}
        className={cx('lp-menu fixed inset-0 z-20 flex flex-col justify-between bg-ink px-4 pt-24 pb-10 text-dark-text lg:hidden', open && 'is-open')}
        aria-hidden={!open}
        inert={!open}
      >
        <nav aria-label={t('landing.nav.main')} className="flex flex-col">
          {NAV.map((n, i) => (
            <AnchorLink
              key={n.id}
              id={n.id}
              onNavigate={() => setOpen(false)}
              style={{ '--i': i }}
              className="lp-menu-item hd border-b border-dark-line py-4 text-[44px] text-dark-text no-underline"
            >
              {t(`landing.nav.${n.key}`)}
            </AnchorLink>
          ))}
        </nav>
        <div className="lp-menu-item flex flex-col gap-4" style={{ '--i': NAV.length }}>
          <RollButton to="/start" variant="accent" size="lg" full>
            {t('landing.nav.start')}
          </RollButton>
          <a
            href={CONTACT_PHONE_WA}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 text-[18px] font-semibold text-dark-text no-underline"
          >
            <PlatformLogo platform="whatsapp" size={22} className="text-[#25D366]" />
            {t('landing.nav.whatsapp')}: <span className="font-mono">{CONTACT_PHONE_DISPLAY}</span>
          </a>
          <p className="m-0 font-mono text-[12px] tracking-[.08em] text-dark-muted">{t('common.values')}</p>
        </div>
      </div>
    </>
  )
}
