import { useTranslation } from 'react-i18next'
import { Reveal, cx } from '../sb'
import { SKIN } from './skins'

const svg = { width: 52, height: 52, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

const CARDS = [
  { n: 1, skin: 'cream', icon: <svg {...svg}><path d="M4 4h12l4 4v12H4zM8 10h8M8 14h8M8 18h5" /></svg> },
  { n: 2, skin: 'ink', icon: <span lang="hi" aria-hidden="true" className="font-serif text-[56px] leading-none font-extrabold">अ</span> },
  { n: 3, skin: 'cream', icon: <svg {...svg}><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg> },
  { n: 4, skin: 'cream', icon: <svg {...svg}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> },
  { n: 5, skin: 'saffron', icon: <svg {...svg}><path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L3.3 9.2l6.1-.6z" /></svg> },
  { n: 6, skin: 'cream', icon: <svg {...svg}><path d="M4 6h16M4 12h16M4 18h10" /></svg> },
  { n: 7, skin: 'ink', icon: <svg {...svg}><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg> },
  { n: 8, skin: 'cream', icon: <svg {...svg}><path d="M6 21V4" /><path d="M7 4.5c3 .6 5.5 2 9 2.6L12 9.5l4.5 2.5c-3.5.8-6.5-.6-9.5 0z" /><circle cx="17" cy="17" r="2.6" /><path d="M13 21c.6-2 2.2-3 4-3s3.4 1 4 3" /></svg> },
]

/** Why it's different: eight bento cards (a snapping row on phones). */
export default function Why() {
  const { t } = useTranslation()
  return (
    <section className="flex flex-col gap-5 px-4 pt-6 pb-10 sm:gap-8 sm:px-[clamp(16px,4vw,48px)] sm:pt-[clamp(64px,9vw,140px)] sm:pb-[clamp(64px,9vw,140px)]">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 className="hd lp-h2 text-[clamp(56px,8vw,128px)]">
          {t('landing.why.h1')}
          <br />
          {t('landing.why.h2')}
        </h2>
      </div>
      <span aria-hidden="true" className="-mb-3 self-end font-mono text-[13px] text-muted sm:hidden">{t('landing.swipe')} →</span>
      <Reveal stagger className="lp-snap grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
        {CARDS.map((c) => {
          const s = SKIN[c.skin]
          return (
            <div key={c.n}>
              <div className={cx('lp-bento flex h-full min-h-[220px] flex-col justify-between gap-4 rounded-[28px] border p-6 sm:min-h-[280px] sm:gap-6 sm:p-8', s.card)}>
                <span className="lp-bi self-start">{c.icon}</span>
                <div className="flex flex-col gap-2">
                  <h3 className="hd text-[34px] sm:text-[38px]">{t(`landing.why.b${c.n}Title`)}</h3>
                  <p className={cx('lp-muted bd m-0', s.body)}>{t(`landing.why.b${c.n}Body`)}</p>
                </div>
              </div>
            </div>
          )
        })}
      </Reveal>
    </section>
  )
}
