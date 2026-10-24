import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icons, LangToggle, LineReveal, Marquee, RollButton, Wordmark } from '../sb'
import SiteFooter from './SiteFooter.jsx'

const MQ = 'JAI SHREE RAM ✦ जय श्री राम ✦ CHARACTER ✦ CULTURE ✦ NATION ✦ भारत माता की जय ✦'

/**
 * Public single-message page (Donate, Join). `area` is the i18n block under
 * `app.<area>`; the CTA links to `href` when one exists, otherwise the
 * placeholder note is shown instead.
 */
export default function SimplePage({ area, href }) {
  const { t } = useTranslation()
  const k = (key) => t(`app.${area}.${key}`)
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="flex items-center justify-between gap-4 border-b-[1.5px] border-ink px-4 py-3 sm:px-10 sm:py-4">
        <Wordmark to="/" size={28} />
        <LangToggle />
      </header>

      <main className="flex flex-1 flex-col justify-center gap-8 px-4 py-14 sm:px-10 sm:py-20">
        <span className="mono-label text-muted">{k('eyebrow')}</span>
        <LineReveal className="m-0 text-[clamp(64px,11vw,168px)]" lines={[k('h1'), k('h2')]} />
        <p className="bd sb-fade-in m-0 max-w-xl text-[20px] text-ink-2">{k('body')}</p>
        <div className="sb-fade-in flex flex-wrap items-center gap-4">
          {/* TODO(owner): payment / sign-up link. */}
          {href ? (
            <RollButton variant="accent" size="lg" href={href} target="_blank" rel="noreferrer noopener">{k('cta')}</RollButton>
          ) : (
            <>
              <RollButton variant="accent" size="lg" disabled>{k('cta')}</RollButton>
              <span className="font-mono text-[13px] text-muted">{k('placeholder')}</span>
            </>
          )}
        </div>
        <Link to="/" className="sb-ul inline-flex min-h-11 items-center gap-2 self-start font-semibold text-ink">
          <Icons.ArrowLeft size={18} /> {k('back')}
        </Link>
      </main>

      <Marquee text={MQ} className="border-y-[1.5px] border-ink bg-saffron py-3" itemClassName="font-display text-[32px] font-bold uppercase leading-[1.2]" />
      <SiteFooter />
    </div>
  )
}
