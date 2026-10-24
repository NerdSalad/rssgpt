import { useTranslation } from 'react-i18next'
import { cx } from '../sb'

/**
 * Marquee band (M4) whose items can carry their own colour. Screen readers get
 * `label` once; the two moving copies are aria-hidden. Uses the global
 * .sb-mq classes, like the shared Marquee.
 */
function Band({ items, label, reverse, duration, className, trackClassName, gap }) {
  const copy = (
    <span className="flex shrink-0 items-center" style={{ gap, paddingRight: gap }}>
      {[...items, ...items].map((it, i) => (
        <span key={i} className={it.className}>{it.text}</span>
      ))}
    </span>
  )
  return (
    <div className={cx('sb-mq-wrap overflow-hidden', className)}>
      <span className="sr-only-sb">{label}</span>
      <div aria-hidden="true" className={cx('sb-mq whitespace-nowrap', reverse && 'is-rev', trackClassName)} style={{ '--mq-dur': `${duration}s` }}>
        {copy}
        {copy}
      </div>
    </div>
  )
}

// Band 1 is deliberately mixed-language in both modes (§7).
const BAND_1 = ['Jai Shree Ram', '✦', 'जय श्री राम', '✦', 'Character', '✦', 'Culture', '✦', 'Nation', '✦', 'भारत माता की जय', '✦']

export default function Bands() {
  const { t } = useTranslation()
  const band2 = [
    { text: t('landing.bands.in') },
    { text: '→', className: 'text-saffron' },
    { text: t('landing.bands.out') },
    { text: '·' },
    { text: 'English · हिंदी' },
    { text: '·' },
    { text: 'X · Instagram · WhatsApp · Facebook' },
    { text: '·' },
  ]

  return (
    <section aria-label={t('landing.bands.label')} className="flex flex-col pt-6 pb-10">
      <Band
        items={BAND_1.map((text) => ({ text }))}
        label={BAND_1.join(' ')}
        duration={34}
        gap="40px"
        className="mx-[-40px] -rotate-2 bg-saffron py-[18px] text-ink"
        trackClassName="font-display text-[40px] leading-none font-bold uppercase sm:text-[56px]"
      />
      <Band
        items={band2}
        label={band2.map((b) => b.text).join(' ')}
        reverse
        duration={40}
        gap="36px"
        className="mx-[-40px] -mt-1.5 rotate-[1.4deg] bg-ink py-3.5 text-dark-text"
        trackClassName="font-display text-[26px] leading-none font-semibold uppercase sm:text-[34px]"
      />
    </section>
  )
}
