import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icons, LangToggle, LineReveal, Marquee, RollButton, Wordmark } from '../sb'
import ContactForm from './ContactForm.jsx'
import SiteFooter from './SiteFooter.jsx'

const MQ = 'JAI SHREE RAM ✦ जय श्री राम ✦ CHARACTER ✦ CULTURE ✦ NATION ✦ भारत माता की जय ✦'

/**
 * Public page with a message and a form (Contact, Join, Donate). `area` is the
 * i18n block under `app.<area>`; `form` is the ContactForm kind. `href`, when
 * one exists (a payment page), adds the CTA button above the form.
 */
export default function SimplePage({ area, form = area, href }) {
  const { t } = useTranslation()
  const k = (key) => t(`app.${area}.${key}`)
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-paper text-ink">
      <header className="flex items-center justify-between gap-4 border-b-[1.5px] border-ink px-4 py-3 sm:px-10 sm:py-4">
        <Wordmark to="/" size={28} />
        <LangToggle />
      </header>

      <main className="grid flex-1 grid-cols-[minmax(0,1fr)] items-start gap-10 px-4 py-14 sm:px-10 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-16">
        <div className="flex min-w-0 flex-col gap-8 lg:sticky lg:top-10">
          <span className="mono-label text-muted">{k('eyebrow')}</span>
          <LineReveal className="m-0 text-[clamp(44px,13vw,148px)] break-words" lines={[k('h1'), k('h2')]} />
          <p className="bd sb-fade-in m-0 max-w-xl text-[20px] text-ink-2">{k('body')}</p>
          {href && (
            <RollButton variant="accent" size="lg" href={href} target="_blank" rel="noreferrer noopener" className="sb-fade-in self-start">{k('cta')}</RollButton>
          )}
          <Link to="/" className="sb-ul inline-flex min-h-11 items-center gap-2 self-start font-semibold text-ink">
            <Icons.ArrowLeft size={18} /> {k('back')}
          </Link>
        </div>
        <ContactForm kind={form} className="sb-fade-in" />
      </main>

      <Marquee text={MQ} className="border-y-[1.5px] border-ink bg-saffron py-3" itemClassName="font-display text-[32px] font-bold uppercase leading-[1.2]" />
      <SiteFooter />
    </div>
  )
}
