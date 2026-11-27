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
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)
  const toggleRef = useRef(null)

  // The pages "Start writing" leads to load while the visitor reads, so the click has no wait.
  useEffect(() => {
    prefetchWhenIdle(['/start', '/signup', '/login'])
  }, [])

  // Hide on scroll down, show on scroll up (never near the top).
  useEffect(() => {
    let last = window.scrollY
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        if (Math.abs(y - last) > 6) {
          setHidden(y > last && y > 120)
          last = y
        }
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  // Menu: Escape closes, focus moves in, page doesn't scroll behind it.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    document.documentElement.style.overflow = 'hidden'
    menuRef.current?.querySelector('a')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <header
        className={cx(
          'lp-header sticky top-0 z-30 flex items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr] border-b border-line px-4 py-3 sm:px-[clamp(16px,4vw,48px)] lg:py-[18px]',
          hidden && !open && 'is-hidden',
        )}
      >
        <span className="flex justify-self-start">
          <Wordmark size={32} to="/" />
        </span>

        <nav aria-label={t('landing.nav.main')} className="hidden items-center gap-7 text-[16px] font-medium lg:flex">
          {NAV.map((n) => (
            <AnchorLink key={n.id} id={n.id} className={cx('sb-ul py-2', n.wide && 'hidden xl:inline')}>
              {t(`landing.nav.${n.key}`)}
            </AnchorLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 justify-self-end">
          {/* The RSS-GPT number: full on wide screens, the WhatsApp mark on smaller ones. */}
          <a
            href={CONTACT_PHONE_WA}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('landing.nav.whatsapp')}: ${CONTACT_PHONE_DISPLAY}`}
            className="inline-flex h-11 items-center gap-2 rounded-full border-[1.5px] border-ink px-3 text-[15px] font-semibold whitespace-nowrap no-underline hover:bg-paper-2 min-[1600px]:px-4"
          >
            <PlatformLogo platform="whatsapp" size={18} className="text-[#1FA855]" />
            <span className="hidden font-mono text-[14px] tracking-[.02em] min-[1600px]:inline">{CONTACT_PHONE_DISPLAY}</span>
          </a>
          <LangToggle id="site-lang-toggle" />
          {/* Wrapped: RollButton's own inline-flex would override `hidden`. */}
          <span className="hidden sm:contents">
            <RollButton to="/start" size="sm">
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
            className="grid size-11 place-items-center rounded-full border-[1.5px] border-ink lg:hidden"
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
