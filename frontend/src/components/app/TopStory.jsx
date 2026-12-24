import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { storyMatchesIssue } from '../../api'
import { useAuth } from '../../auth/AuthContext.jsx'
import { TOPIC_FILTERS } from '../../data/issues'
import { regionName } from '../../data/regions'
import { savedCardWho, savedPhoto } from '../../utils/photoStore'
import { MiniCard } from '../scheduler/Preview.jsx'
import { cx, Icons } from '../sb'
import { catFor } from './feedShared.jsx'

const OPPOSITION_PARTY = { congress: { hi: 'कांग्रेस', en: 'Congress' }, samajwadi: { hi: 'सपा', en: 'SP' }, jansuraaj: { hi: 'जन सुराज', en: 'Jan Suraaj' } }

/** The story's issue, as the feed's issue filter would place it: the first that matches, or none. */
function issueOf(story) {
  return TOPIC_FILTERS.find((i) => storyMatchesIssue(story, i.slug))?.slug || ''
}

/** Three small bars for how hot a story is (its topic card's heat, 0 to 3). */
function Heat({ value, on, off = 'rgba(243,238,228,.25)' }) {
  return (
    <span aria-hidden="true" className="inline-flex items-end gap-[3px]">
      {[1, 2, 3].map((i) => <span key={i} className="h-3 w-[5px] rounded-[2px]" style={{ background: i <= value ? on : off }} />)}
    </span>
  )
}

/**
 * The feed's top story, the day's hottest (withTopFirst): a dark card that says so, with its issue, its
 * party and place, two or three lines of what it says, who said it, and beside it the post it would make,
 * drawn live with the app's own card code from its headline and the writer's name and photo.
 */
export default function TopStory({ story, written, onSelect, compact = false }) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const cat = catFor(story)
  const hot = story.heat != null
  const issue = useMemo(() => issueOf(story), [story])
  const tenant = story.category === 'opposition' ? story.tenant : 'bjp'
  const party = story.category === 'opposition' ? (OPPOSITION_PARTY[story.tenant] || {})[lang] : lang === 'en' ? 'BJP' : 'भाजपा'
  const where = story.scope === 'state' && story.region ? regionName(story.region, lang) : t('app.feed.national')
  const who = useMemo(() => savedCardWho(user?.id), [user?.id])
  const photo = useMemo(() => savedPhoto(user?.id), [user?.id])
  const author = who.name ?? user?.name ?? ''
  const role = who.role ?? user?.role ?? ''
  const ink = tenant === 'bjp' ? '#15120E' : '#FFFFFF'
  const label = hot ? t('app.feed.hottest') : t('app.feed.top')

  return (
    <li
      className={cx('feed-rise top-story relative col-span-full overflow-hidden rounded-[28px] bg-ink text-dark-text', compact ? 'p-4' : 'grid grid-cols-[minmax(0,1fr)_220px] items-center gap-7 px-7 py-6')}
      style={{ '--i': 0, gridColumn: compact ? undefined : 'span 12 / span 12' }}
    >
      <span aria-hidden="true" className="top-story-glow pointer-events-none absolute -top-28 right-24 size-[420px] rounded-full" style={{ '--glow': cat.c }} />
      <div className={cx('relative flex min-w-0 flex-col', compact ? 'gap-2.5' : 'gap-3.5')}>
        <span className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[14px] font-bold" style={{ background: cat.c, color: ink }}>
            {label}
            {hot && <Heat value={story.heat} on={ink} off={tenant === 'bjp' ? 'rgba(21,18,14,.3)' : 'rgba(255,255,255,.35)'} />}
          </span>
          {issue && <span className="rounded-full bg-[#2B231C] px-3 py-1 text-[13px] font-semibold">{t(`issues.${issue}.title`)}</span>}
          <span className="rounded-full bg-[#2B231C] px-3 py-1 text-[13px] font-semibold">{party} · {where}</span>
        </span>
        <span className={cx('pt-1 font-serif leading-[1.4] font-bold sm:leading-[1.6]', compact ? 'line-clamp-3 text-[20px]' : 'line-clamp-3 text-[clamp(24px,2.3vw,32px)]')}>{story.headline}</span>
        {story.summary && story.summary !== story.headline && (
          <p className={cx('m-0 leading-[1.5] text-[#D9D0C2] sm:leading-[1.6]', compact ? 'line-clamp-2 text-[16.5px] sm:text-[17.5px]' : 'line-clamp-2 text-[20px]')}>{story.summary}</p>
        )}
        <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            onClick={() => onSelect(story)}
            className="feed-cta inline-flex h-[52px] items-center gap-2 rounded-full px-5 font-display text-[19px] font-bold after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
            style={{ background: cat.c, color: ink }}
            aria-label={`${t('app.feed.ctaTop')}: ${story.headline}`}
          >
            {t('app.feed.ctaTop')} <Icons.ArrowRight size={18} className="feed-arrow" />
          </button>
          {story.speaker && (
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[15px] text-dark-muted">
              <Icons.Mic size={15} className="shrink-0" />
              <span className="sr-only-sb">{t('app.feed.speakerSr')}</span>
              <span className="truncate">{story.speaker}</span>
            </span>
          )}
          {written && (
            <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#9BE0B4]">
              <span aria-hidden="true" className="size-2 rounded-full bg-[#9BE0B4]" />
              {t('app.feed.writtenToday')}
            </span>
          )}
        </span>
      </div>
      {!compact && (
        <figure className="relative m-0 flex flex-col items-center gap-2">
          <span className="block w-[190px] rotate-2 overflow-hidden rounded-xl shadow-[0_26px_40px_-22px_rgba(0,0,0,.95)]">
            <MiniCard headline={story.headline} tenant={tenant} look="dark" layout="classic" author={author} role={role} photo={photo} />
          </span>
          <figcaption className="text-[13px] font-semibold text-[#F4A574]">{t(tenant === 'bjp' ? 'app.feed.topPreview' : 'app.feed.topPreviewOpp')}</figcaption>
        </figure>
      )}
    </li>
  )
}
