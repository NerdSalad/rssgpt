import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Disclaimer, RollButton, Wordmark } from '../sb'
import AnchorLink from './AnchorLink'

/** Closing CTA and the footer, together on one ink section. */
export default function Closing() {
  const { t } = useTranslation()
  const k = (key) => t(`landing.close.${key}`)

  return (
    <section className="flex flex-col gap-14 overflow-hidden bg-ink px-4 pt-[clamp(64px,9vw,140px)] pb-12 text-dark-text sm:px-[clamp(16px,4vw,48px)]">
      <div className="flex flex-wrap items-end justify-between gap-10">
        <Link to="/signup" aria-label={k('label')} className="lp-cl-link hd lp-close flex flex-col text-[clamp(60px,11vw,180px)] text-dark-text no-underline">
          <span className="lp-cl">{k('l1')}</span>
          <span className="lp-cl">{k('l2')}</span>
          <span className="lp-cl">{k('l3')}</span>
          <span className="lp-cl text-saffron">{k('l4')}</span>
        </Link>

        <div className="flex max-w-[360px] flex-col gap-4">
          {/* Brand greeting, Devanagari in both languages (§4.1 item 11). */}
          <span lang="hi" className="font-serif text-[40px] leading-[1.3] font-extrabold text-saffron sm:text-[44px]">जय श्री राम</span>
          {/* TODO(placeholder): free plan and limits. */}
          <p className="bd m-0 text-dark-muted">{k('freeNote')}</p>
          <RollButton to="/signup" variant="accent" size="lg">
            {k('startFree')}
          </RollButton>
          <span className="text-[15px] text-dark-muted">
            {k('questions')}{' '}
            <Link to="/contact" className="sb-ul inline-flex min-h-11 items-center text-dark-text">{k('contactEmail')}</Link>
          </span>
        </div>
      </div>

      <footer className="flex flex-col gap-8 border-t border-dark-line pt-8">
        <div className="flex flex-wrap justify-between gap-8">
          <div className="flex max-w-[560px] flex-col gap-4">
            <Disclaimer dark className="text-[17px]!" />
            {/* The company behind RSS-GPT (as AmbedkarGPT's footer had it). */}
            <address className="flex flex-col gap-1 font-mono text-[16px] not-italic leading-relaxed text-dark-muted">
              <span className="text-dark-text">KalpiT Ltd</span>
              <span>71-75 Shelton Street, Covent Garden, London WC2H 9JQ</span>
            </address>
          </div>
          <nav aria-label={t('landing.nav.footer')} className="flex flex-wrap gap-x-7 gap-y-2 text-[18px]">
            <AnchorLink id="how" className="sb-ul py-2.5 text-dark-text">{t('landing.nav.how')}</AnchorLink>
            <AnchorLink id="faq" className="sb-ul py-2.5 text-dark-text">{t('landing.nav.faq')}</AnchorLink>
            <Link to="/contact" className="sb-ul py-2.5 text-dark-text">{t('landing.footer.contact')}</Link>
            {/* TODO(placeholder): Privacy and Terms URLs. */}
            <a href="#" className="sb-ul py-2.5 text-dark-text">{t('landing.footer.privacy')}</a>
            <a href="#" className="sb-ul py-2.5 text-dark-text">{t('landing.footer.terms')}</a>
          </nav>
          <div className="flex flex-wrap gap-2.5">
            <RollButton to="/donate" variant="ghost" size="md" arrow={false}>{t('common.donate')}</RollButton>
            <RollButton to="/join" variant="accent" size="md" arrow={false}>{t('common.join')}</RollButton>
          </div>
        </div>

        <div aria-hidden="true" className="lp-px -mb-[.12em]">
          <Wordmark size="clamp(84px, 18vw, 300px)" mark={false} style={{ lineHeight: 0.78, letterSpacing: '-.02em' }} />
        </div>

        <div className="flex flex-wrap justify-between gap-4 font-mono text-[15px] text-dark-muted">
          <span>{t('common.rights')}</span>
          <span>{t('common.developedBy')}</span>
        </div>
      </footer>
    </section>
  )
}
