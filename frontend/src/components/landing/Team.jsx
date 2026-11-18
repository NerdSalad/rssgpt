import { useTranslation } from 'react-i18next'
import { SKINS } from '../../data/leaders'
import { TEAM } from '../../data/team'
import { cx } from '../sb'
import useMediaQuery from './useMediaQuery'
import { DriftRow } from './Voices'

function TeamCard({ m, lang, width, copy }) {
  const { t } = useTranslation()
  const s = SKINS[m.skin]
  return (
    <div
      className={cx('sb-vc flex shrink-0 flex-col gap-3 rounded-[24px] border p-4', copy && 'sb-lc-copy')}
      style={{ width, background: s.bg, color: s.fg, borderColor: s.edge }}
      aria-hidden={copy || undefined}
    >
      <div className="lp-team-ph relative aspect-[4/5] overflow-hidden rounded-[18px]" style={{ background: s.phBg }}>
        <img
          src={m.photo}
          alt={copy ? '' : lang === 'hi' ? m.hi : m.name}
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          style={{ objectPosition: m.position }}
        />
      </div>
      <div className="flex flex-col gap-0.5">
        {lang === 'hi' ? (
          <strong className="font-serif text-[19px] leading-[1.5] font-bold">{m.hi}</strong>
        ) : (
          <>
            <strong className="font-display text-[24px] leading-none font-bold uppercase">{m.name}</strong>
            <span lang="hi" className="font-serif text-[15px] leading-[1.6]" style={{ color: s.sub }}>{m.hi}</span>
          </>
        )}
      </div>
      <div className="mt-auto border-t pt-2.5 text-[14px] leading-snug" style={{ borderColor: s.edge, color: s.sub }}>
        {t(`landing.team.roles.${m.role}`)}
      </div>
    </div>
  )
}

/** The team (as on AmbedkarGPT), in RSS-GPT's card skins. */
export default function Team() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const small = useMediaQuery('(max-width: 767px)')
  return (
    <section id="team" className="flex scroll-mt-20 flex-col gap-10 pb-[clamp(64px,8vw,120px)]">
      <div className="flex flex-wrap items-end justify-between gap-5 px-4 sm:px-[clamp(16px,4vw,48px)]">
        <h2 className="hd lp-h2 m-0 text-[clamp(56px,8vw,128px)]">
          {t('landing.team.h1')}
          <br />
          <span className="text-saffron">{t('landing.team.h2')}</span>
        </h2>
        <p className="bd m-0 max-w-[420px] text-ink-2">{t('landing.team.body')}</p>
      </div>
      {/* The same drifting row as the leaders: a finger can drag it, hover pauses it. */}
      <DriftRow
        items={TEAM}
        duration={56}
        render={(m, c) => <TeamCard key={`${c}-${m.id}`} m={m} lang={lang} width={small ? 210 : 264} copy={c > 0} />}
      />
    </section>
  )
}
