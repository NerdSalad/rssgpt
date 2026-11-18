import { useTranslation } from 'react-i18next'
import { SKINS } from '../../data/leaders'
import { TEAM } from '../../data/team'
import { Reveal } from '../sb'

function TeamCard({ m, lang }) {
  const { t } = useTranslation()
  const s = SKINS[m.skin]
  return (
    <div
      className="sb-vc flex h-full flex-col gap-3 rounded-[24px] border p-4"
      style={{ background: s.bg, color: s.fg, borderColor: s.edge }}
    >
      <div className="lp-team-ph relative aspect-[4/5] overflow-hidden rounded-[18px]" style={{ background: s.phBg }}>
        <img
          src={m.photo}
          alt={lang === 'hi' ? m.hi : m.name}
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
  return (
    <section id="team" className="flex scroll-mt-20 flex-col gap-10 px-4 pb-[clamp(64px,8vw,120px)] sm:px-[clamp(16px,4vw,48px)]">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 className="hd lp-h2 m-0 text-[clamp(56px,8vw,128px)]">
          {t('landing.team.h1')}
          <br />
          <span className="text-saffron">{t('landing.team.h2')}</span>
        </h2>
        <p className="bd m-0 max-w-[420px] text-ink-2">{t('landing.team.body')}</p>
      </div>
      <Reveal stagger className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {TEAM.map((m) => (
          <div key={m.id}>
            <TeamCard m={m} lang={lang} />
          </div>
        ))}
      </Reveal>
    </section>
  )
}
