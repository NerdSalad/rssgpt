import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Icons, LineReveal, RollButton, prefersReducedMotion } from '../sb'
import DhwajScene from './DhwajScene'

// How far each layer leans with the pointer, in px: far things least against the page, near ones the other way.
const DEPTH = [['.dz-far', 12, 8], ['.dz-mid', 7, 0], ['.dz-temple', -4, 0]]

/** The scene's layers lean a few pixels with a mouse. */
function usePointerDepth(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion() || !window.matchMedia?.('(hover: hover) and (min-width: 1024px)').matches) return undefined
    const layers = DEPTH.map(([s, x, y]) => [el.querySelector(`.lp-scene ${s}`), x, y])
    const onMove = (e) => {
      const mx = (e.clientX / window.innerWidth) * 2 - 1
      const my = (e.clientY / window.innerHeight) * 2 - 1
      layers.forEach(([layer, x, y]) => { layer.style.translate = `${(mx * x).toFixed(1)}px ${(my * y).toFixed(1)}px` })
    }
    el.addEventListener('pointermove', onMove, { passive: true })
    return () => el.removeEventListener('pointermove', onMove)
  }, [ref])
}

/**
 * First screen: sunrise over the Ram Mandir fills it edge to edge, up behind the
 * header, with the text on the pale side of the sky and a dark ledge at its foot.
 * Tablets have the text above the temple; on phones the scene sits behind the text.
 * The entrance (landing.css) runs as the arrival curtain lifts: the sun comes up,
 * the temple rises, the pole goes up and the flag unfurls, while the text arrives.
 */
export default function Hero() {
  const { t } = useTranslation()
  const ref = useRef(null)
  usePointerDepth(ref)

  return (
    <section
      ref={ref}
      id="top"
      className="lp-hero relative flex flex-col overflow-hidden"
    >
      <div className="lp-scene absolute max-md:hidden">
        <DhwajScene label={t('landing.hero.flagAlt')} className="absolute inset-0" />
      </div>
      {/* Phones: anchored right and masked, so the art dissolves before the headline and the button. */}
      <div aria-hidden="true" className="lp-hero-bg pointer-events-none absolute top-[46px] right-0 h-[455px] w-full md:hidden">
        <DhwajScene label="" className="relative h-full" />
      </div>

      <div className="lp-hero-text relative flex min-w-0 flex-col px-4 pt-6 pb-10 sm:px-[clamp(16px,4vw,48px)] sm:pt-10 lg:flex-1 lg:justify-center lg:py-3 lg:pr-0">
        <LineReveal
          className="lp-h-hero m-0"
          lines={[t('landing.hero.l1'), t('landing.hero.l2'), t('landing.hero.l3')]}
          step={90}
        />

        <div className="lp-in flex flex-col gap-2.5" style={{ '--in': '400ms', '--dur': '550ms' }}>
          <p className="hd lp-hero-line m-0 text-[clamp(25px,2.4vw,36px)] text-ink-2">{t('landing.hero.line')}</p>
          <p className="bd lp-hero-sub m-0 max-w-[640px] text-[18px] leading-[1.6] text-ink-2 sm:text-[20px] xl:text-[21px]">{t('landing.hero.sub')}</p>
        </div>

        {/* One call to action: the full width on a phone, so it reads at a glance; on a desktop it sits left. */}
        <div className="lp-in flex" style={{ '--in': '550ms', '--dur': '450ms' }}>
          <RollButton to="/start" variant="accent" className="lp-hero-cta whitespace-nowrap sm:h-[58px]! sm:text-[19px]! max-sm:h-[62px]! max-sm:w-full max-sm:text-[20px]!">
            {t('landing.hero.ctaStart')}
          </RollButton>
        </div>

        <ul className="lp-in m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-2 p-0 text-[13px] whitespace-nowrap text-ink-2 max-sm:justify-center min-[400px]:text-[15px] sm:gap-x-[22px] sm:text-[17px]" style={{ '--in': '650ms', '--dur': '450ms' }}>
          {['check1', 'check3'].map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5 sm:gap-2">
              <Icons.Check size={18} className="text-saffron-deep" strokeWidth={2.6} />
              {t(`landing.hero.${k}`)}
            </li>
          ))}
        </ul>
      </div>

      {/* The ledge the scene stands on. */}
      <div className="lp-ledge relative flex h-[68px] shrink-0 items-center justify-between gap-6 bg-ink px-[clamp(16px,4vw,48px)] text-dark-text max-md:hidden">
        {/* Brand greeting: Devanagari in both languages (§7). */}
        <span lang="hi" className="lp-in font-serif text-[24px] leading-[1.4] font-extrabold" style={{ '--in': '900ms' }}>भारत माता की जय</span>
        <span className="lp-in font-mono text-[13px] tracking-[.08em] text-[#E8DFD2]" style={{ '--in': '980ms' }}>{t('common.valuesCaps')}</span>
        <span className="lp-in text-[14px] text-dark-muted" style={{ '--in': '1060ms' }}>{t('landing.hero.place')}</span>
      </div>
    </section>
  )
}
