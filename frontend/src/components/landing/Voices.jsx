import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LEADER_GROUPS } from '../../data/leaders'
import { LeaderCard, cx } from '../sb'
import useMediaQuery from './useMediaQuery'

const COPIES = 4

/**
 * Auto-scrolling leader row (M18). The list renders 4 times; only the first
 * copy is exposed to assistive tech. The track moves -25% (one copy) per loop
 * and pauses on hover, focus-within, and while a finger is down. Under reduced
 * motion the copies are hidden and the row scrolls by hand (index.css).
 */
function LeaderCarousel({ group, lang, cardWidth }) {
  const [held, setHeld] = useState(false)
  const release = () => setHeld(false)
  return (
    <div
      className={cx('sb-lc-viewport pt-2 pb-6', held && 'is-held')}
      onPointerDown={(e) => e.pointerType !== 'mouse' && setHeld(true)}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
    >
      <div className={cx('sb-lc-track', group.reverse && 'is-rev')} style={{ '--lc-dur': `${group.duration}s` }}>
        {Array.from({ length: COPIES }, (_, c) =>
          group.leaders.map((l) => (
            <LeaderCard
              key={`${c}-${l.slug}`}
              leader={l}
              lang={lang}
              width={cardWidth}
              copy={c > 0}
              className={c > 0 ? 'sb-lc-copy' : undefined}
              to={c === 0 ? `/signup?voice=${l.slug}` : undefined}
            />
          )),
        )}
      </div>
    </div>
  )
}

export default function Voices() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const small = useMediaQuery('(max-width: 767px)')

  return (
    <section id="voices" className="flex scroll-mt-20 flex-col gap-10 pt-[clamp(40px,5vw,72px)] pb-[clamp(48px,6vw,96px)]">
      <div className="flex flex-wrap items-end justify-between gap-5 px-4 sm:px-[clamp(16px,4vw,48px)]">
        <h2 className="hd lp-h2 m-0 text-[clamp(56px,8vw,128px)]">
          {t('landing.voices.h1')}
          <br />
          {t('landing.voices.h2')}
        </h2>
        <p className="bd m-0 max-w-[400px] text-ink-2">{t('landing.voices.body')}</p>
      </div>

      {LEADER_GROUPS.map((g) => (
        <div key={g.id} className="flex flex-col gap-3.5">
          <h3 className="mx-4 flex flex-wrap items-baseline gap-x-3.5 gap-y-1 border-t-[1.5px] border-ink pt-4 font-normal sm:mx-[clamp(16px,4vw,48px)]">
            <span className="hd text-[28px] sm:text-[36px]">{g.title[lang]}</span>
            {/* The alternate-script title appears in English mode only, so Hindi mode stays Hindi-only. */}
            {lang === 'en' && <span lang="hi" className="font-serif text-[18px] text-muted">{g.title.hi}</span>}
            <span className="ml-auto font-mono text-[13px] text-muted">
              {t('landing.voices.count', { n: String(g.leaders.length).padStart(2, '0') })}
            </span>
          </h3>
          <LeaderCarousel group={g} lang={lang} cardWidth={small ? 200 : 248} />
        </div>
      ))}
    </section>
  )
}
