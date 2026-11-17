import { useTranslation } from 'react-i18next'
import { Icons, LineReveal, RollButton, Wordmark } from '../sb'
import DhwajScene from './DhwajScene'
import { useLandingScroll } from './scroll'

function FlagPanel() {
  const { t } = useTranslation()
  // The Bhagwa Dhwaj over the Ram Mandir at sunrise. Nothing is drawn over the
  // flag (§1.7): the caption is a solid strip below the art.
  return (
    <div className="lp-flag-panel flex min-w-0 flex-[1_1_460px] flex-col overflow-hidden rounded-[36px] border border-[#E5D8C6] max-md:hidden">
      <div className="relative min-h-0 flex-1">
        <DhwajScene label={t('landing.hero.flagAlt')} className="lp-flag" />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 bg-ink px-5 pt-4 pb-5 text-dark-text sm:px-7 sm:pt-5 sm:pb-[22px]">
        <div className="flex flex-col gap-0.5">
          {/* Brand greeting: Devanagari in both languages (§7). */}
          <span lang="hi" className="font-serif text-[26px] leading-[1.4] font-extrabold sm:text-[34px]">भारत माता की जय</span>
          <span className="font-mono text-[12px] tracking-[.08em] text-[#E8DFD2]">{t('common.valuesCaps')}</span>
        </div>
        <Wordmark size={26} tone="ink" />
      </div>
    </div>
  )
}

export default function Hero() {
  const { t } = useTranslation()
  const { scrollTo } = useLandingScroll()

  return (
    <section
      id="top"
      className="lp-hero-bhagwa relative flex flex-wrap items-center gap-[clamp(32px,4vw,64px)] bg-[#C2501A] px-4 pt-[clamp(32px,5vw,64px)] pb-14 sm:px-[clamp(16px,4vw,48px)] lg:min-h-[820px]"
    >
      {/* Phones: the flag and the Ram Mandir sit behind the text, as the
          portrait does on AmbedkarGPT, rather than as a panel a screen
          further down. Anchored right and masked so they dissolve before the
          headline and the buttons; they come in from a blur to sharp once
          the landing curtain has lifted. */}
      <div aria-hidden="true" className="lp-hero-bg pointer-events-none absolute top-[40px] right-0 h-[620px] w-[88%] md:hidden">
        <DhwajScene label="" className="h-full w-full" />
      </div>
      <div className="relative flex min-w-0 flex-[1.15_1_520px] flex-col gap-[26px]">
        <span className="sb-fade-in inline-flex flex-col items-start gap-0.5 self-start rounded-[22px] border-[1.5px] border-white px-[18px] py-2 text-[15px] font-semibold sm:text-[16px]">
          <span className="inline-flex items-center gap-2.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-white" />
            <span className="font-serif font-bold">{t('common.greet')}</span>
          </span>
          <span>{t('common.values')}</span>
        </span>

        <LineReveal
          className="lp-h-hero m-0 text-[clamp(52px,8.4vw,136px)]"
          lines={[t('landing.hero.l1'), t('landing.hero.l2'), t('landing.hero.l3')]}
          accentClassName="text-ink"
          step={100}
        />

        <p className="sb-fade-in hd lp-hero-line m-0 text-[clamp(24px,2.4vw,34px)] text-white">{t('landing.hero.line')}</p>
        <p className="sb-fade-in bd m-0 max-w-[600px] text-[18px] leading-[1.7] text-white sm:text-[20px]">{t('landing.hero.sub')}</p>

        <div className="sb-fade-in flex flex-wrap gap-3">
          <RollButton to="/signup" variant="primary" size="lg">
            {t('landing.hero.ctaStart')}
          </RollButton>
          <RollButton
            href="#how"
            variant="ghost"
            size="lg"
            className="border-white text-white hover:bg-white/10"
            onClick={(e) => {
              e.preventDefault()
              scrollTo('#how')
            }}
          >
            {t('landing.hero.ctaHow')}
          </RollButton>
        </div>

        <ul className="sb-fade-in m-0 flex list-none flex-wrap items-center gap-x-[22px] gap-y-2.5 p-0 pt-1.5 text-[16px] text-white">
          {['check1', 'check2', 'check3'].map((k) => (
            <li key={k} className="inline-flex items-center gap-2">
              <Icons.Check size={18} className="text-white" strokeWidth={2.6} />
              {t(`landing.hero.${k}`)}
            </li>
          ))}
        </ul>
      </div>

      <FlagPanel />
    </section>
  )
}
