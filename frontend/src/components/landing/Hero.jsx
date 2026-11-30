import { useTranslation } from 'react-i18next'
import { Icons, LineReveal, RollButton, Wordmark } from '../sb'
import DhwajScene from './DhwajScene'
import { useLandingScroll } from './scroll'

// Phones: the two hero buttons are smaller so they share one line.
// On a phone the two buttons share the line and fill it edge to edge (the first, with the
// longer words, a little wider), tall enough to tap, the text as large as fits and never
// wrapped. On the narrowest phones they stack, each the full width.
const PHONE_BTN = [
  'max-[479px]:h-[54px]! max-[479px]:min-w-0 max-[479px]:flex-1 max-[479px]:gap-1.5! max-[479px]:px-3! max-[479px]:whitespace-nowrap',
  'max-[479px]:text-[11.5px]! min-[375px]:max-[479px]:text-[12px]! min-[380px]:max-[479px]:text-[13px]!',
  'min-[400px]:max-[479px]:text-[14px]! min-[420px]:max-[479px]:text-[15px]!',
  'max-[359px]:w-full max-[359px]:flex-none max-[359px]:text-[15px]!',
].join(' ')
const PHONE_BTN_FIRST = `${PHONE_BTN} max-[479px]:flex-[1.3_1_0] max-[359px]:flex-none`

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
      className="relative flex flex-wrap items-center gap-[clamp(32px,4vw,64px)] px-4 pt-[clamp(32px,5vw,64px)] pb-8 sm:px-[clamp(16px,4vw,48px)] sm:pb-14 lg:min-h-[820px]"
    >
      {/* Phones: the flag and the Ram Mandir sit behind the text, as the
          portrait does on AmbedkarGPT, rather than as a panel a screen
          further down. Anchored right and masked so they dissolve before the
          headline and the buttons; they come in from a blur to sharp once
          the landing curtain has lifted. */}
      <div aria-hidden="true" className="lp-hero-bg pointer-events-none absolute top-[96px] right-0 h-[455px] w-full md:hidden">
        <DhwajScene label="" className="h-full w-full" />
      </div>
      <div className="relative flex min-w-0 flex-[1.15_1_520px] flex-col gap-[26px]">
        <span className="sb-fade-in inline-flex max-w-full flex-nowrap items-center gap-x-2 self-start rounded-full border-[1.5px] border-ink px-3.5 py-1.5 text-[11.5px] font-semibold whitespace-nowrap uppercase min-[400px]:gap-x-2.5 min-[400px]:text-[13px] sm:gap-x-3 sm:px-[18px] sm:text-[16px]">
          <span aria-hidden="true" className="size-2 rounded-full bg-saffron" />
          <span className="font-serif font-bold text-saffron-deep">{t('common.greet')}</span>
          <span aria-hidden="true">·</span>
          <span>{t('common.values')}</span>
        </span>

        <LineReveal
          className="lp-h-hero m-0 text-[clamp(52px,8.4vw,136px)]"
          lines={[t('landing.hero.l1'), t('landing.hero.l2'), t('landing.hero.l3')]}
          step={100}
        />

        <p className="sb-fade-in hd lp-hero-line m-0 text-[clamp(24px,2.4vw,34px)] text-ink-2">{t('landing.hero.line')}</p>
        <p className="sb-fade-in bd m-0 max-w-[600px] text-[18px] leading-[1.7] text-ink-2 sm:text-[20px]">{t('landing.hero.sub')}</p>

        <div className="sb-fade-in flex gap-2.5 max-[479px]:flex-nowrap max-[359px]:flex-col sm:flex-wrap sm:gap-3">
          <RollButton to="/start" variant="accent" size="lg" className={PHONE_BTN_FIRST}>
            {t('landing.hero.ctaStart')}
          </RollButton>
          <RollButton
            href="#how"
            variant="secondary"
            size="lg"
            className={PHONE_BTN}
            onClick={(e) => {
              e.preventDefault()
              scrollTo('#how')
            }}
          >
            {t('landing.hero.ctaHow')}
          </RollButton>
        </div>

        <ul className="sb-fade-in m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2.5 p-0 pt-1.5 text-[14px] whitespace-nowrap text-ink-2 min-[400px]:text-[15px] sm:gap-x-[22px] sm:text-[16px]">
          {['check1', 'check3'].map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5 sm:gap-2">
              <Icons.Check size={18} className="text-saffron-deep" strokeWidth={2.6} />
              {t(`landing.hero.${k}`)}
            </li>
          ))}
        </ul>
      </div>

      <FlagPanel />
    </section>
  )
}
