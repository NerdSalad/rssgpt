import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, Icons } from '../sb'

function readingMinutes(...texts) {
  const words = texts.join(' ').trim().split(/[\s।]+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/**
 * The picked story, read before writing about it: headline, the full summary,
 * the one-line description when it adds something, and date · kind · source ·
 * reading time, with a link to the source video. `compact` (once a post is on
 * screen) folds it to the headline and meta, openable.
 */
export default function StoryDetail({ story, loading, compact = false }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  if (!story && !loading) return null

  if (loading && !story) {
    return (
      <div role="status" aria-label={t('app.storyDetail.loading')} className="app-shimmer flex flex-col gap-3 rounded-[20px] border-[1.5px] border-line bg-card p-6">
        <span className="h-6 w-4/5 rounded-full bg-paper-2" />
        <span className="h-4 w-full rounded-full bg-paper-2" />
        <span className="h-4 w-11/12 rounded-full bg-paper-2" />
        <span className="h-4 w-2/3 rounded-full bg-paper-2" />
      </div>
    )
  }

  const lang = i18n.language
  const summary = story.summary || story.description || ''
  // The description is shown too only when it says something the summary doesn't.
  const extra = story.description && !summary.includes(story.description.slice(0, 40)) && story.description !== summary
    ? story.description
    : ''
  const minutes = readingMinutes(summary, extra)
  // A Sangh story shows no date: its feed is shuffled, never dated.
  const sanghStory = story.category === 'sangh' || story.tenant === 'rss'
  const date = sanghStory ? '' : story.date
    ? new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(story.date)
    : story.time || ''
  const kind = story.contentType === 'press_conference' ? t('app.storyDetail.pressConference') : t('app.storyDetail.news')
  const showBody = !compact || open

  return (
    <article className={cx('flex flex-col rounded-[20px] border-[1.5px] bg-card', compact ? 'gap-2 border-line p-4' : 'gap-4 border-ink p-5 sm:p-7')}>
      {/* The Sangh's story has no strip: no party chip, label or speaker. */}
      {story.category !== 'sangh' && story.tenant !== 'rss' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={cx(
            'inline-flex min-h-7 items-center rounded-full px-3 text-[12px] font-semibold',
            story.category === 'opposition' ? 'bg-ink text-paper' : story.category === 'own' ? 'bg-saffron text-ink' : 'bg-paper-2 text-ink-2',
          )}>
            {story.source}
          </span>
          <span className="font-mono text-[12px] tracking-[.06em] text-muted uppercase">{t('app.storyDetail.label')}</span>
          {story.speaker && (
            <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-ink">
              <Icons.Mic size={16} />
              {t('app.feed.speaker', { name: story.speaker })}
            </span>
          )}
        </div>
      )}

      <h3 className={cx('m-0 font-serif font-bold text-ink', compact ? 'text-[18px] leading-[1.6]' : 'text-[clamp(24px,2.6vw,32px)] leading-[1.45]')}>
        {story.headline}
      </h3>

      {showBody && (
        <div id={bodyId} className="flex flex-col gap-4">
          {summary && <p className="m-0 font-serif text-[18px] leading-[2] text-ink-2 sm:text-[20px]">{summary}</p>}
          {extra && <p className="m-0 border-t border-line pt-4 font-serif text-[17px] leading-[1.95] text-ink-2 sm:text-[18px]">{extra}</p>}
          {!summary && !extra && <p className="m-0 text-[15px] text-muted">{t('app.storyDetail.noSummary')}</p>}
        </div>
      )}

      <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[13px] text-muted', !compact && 'border-t border-line pt-4')}>
        {date && <span>{date}</span>}
        <span>{kind}</span>
        {showBody && <span>{t('app.storyDetail.minRead', { n: minutes })}</span>}
        {/* Where a story comes from is internal: local development only. */}
        {import.meta.env.DEV && story.sourceUrl && showBody && (
          <a
            href={story.sourceUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex min-h-11 items-center font-body text-[14px] font-semibold text-saffron-deep underline underline-offset-4 hover:text-ink"
          >
            {t('app.storyDetail.watchSource')} ↗
          </a>
        )}
        {compact && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((o) => !o)}
            className="ml-auto inline-flex min-h-11 items-center font-body text-[14px] font-semibold text-ink-2 underline underline-offset-4"
          >
            {open ? t('app.storyDetail.showLess') : t('app.storyDetail.readStory')}
          </button>
        )}
      </div>
    </article>
  )
}
