import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ISSUES } from '../../data/issues'
import { cx, Pill, Select } from '../sb'

export const CATEGORIES = ['all', 'own', 'opposition', 'general']
export const PAGE_SIZE = 12

const truncate = (s, n) => (s && s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s || '')

function dayKey(d) {
  return d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : ''
}

/** "Today" / "Yesterday" / "Fri, 23 Oct", in the UI language. */
function dayLabel(d, t, lang) {
  if (!d) return ''
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86400000)
  if (dayKey(d) === dayKey(today)) return t('app.feed.today')
  if (dayKey(d) === dayKey(yesterday)) return t('app.feed.yesterday')
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(d)
}

/** Page numbers with ellipses: 1 … 4 5 6 … 12. */
function pageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const items = [1]
  const from = Math.max(2, current - 1)
  const to = Math.min(total - 1, current + 1)
  if (from > 2) items.push('…')
  for (let i = from; i <= to; i++) items.push(i)
  if (to < total - 1) items.push('…')
  items.push(total)
  return items
}

function FeedCard({ story, written, onSelect }) {
  const { t } = useTranslation()
  const tag =
    story.category === 'opposition' ? 'bg-ink text-paper' : story.category === 'own' ? 'bg-saffron text-ink' : 'bg-paper-2 text-ink-2'
  return (
    <button
      type="button"
      onClick={() => onSelect(story)}
      className="app-lift group flex h-full w-full flex-col gap-3 rounded-[24px] border-[1.5px] border-line bg-card p-5 text-left text-ink transition-colors duration-300 hover:border-ink sm:p-6"
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className={cx('inline-flex min-h-7 items-center rounded-full px-3 text-[12px] font-semibold', tag)}>{story.source}</span>
        {story.contentType === 'press_conference' && (
          <span className="font-mono text-[11px] tracking-[.06em] text-muted uppercase">{t('app.storyDetail.pressConference')}</span>
        )}
        <span className="ml-auto font-mono text-[12px] text-muted">{story.time}</span>
      </span>
      <span className="font-serif text-[19px] leading-[1.55] font-bold sm:text-[20px]">{story.headline}</span>
      {story.summary && (
        <span className="font-serif text-[15.5px] leading-[1.85] text-ink-2">{truncate(story.summary, 190)}</span>
      )}
      <span className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3">
        {written ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success">
            <span aria-hidden="true" className="size-2 rounded-full bg-success" />
            {t('app.feed.writtenToday')}
          </span>
        ) : (
          <span />
        )}
        <span className="text-[14px] font-semibold text-saffron-deep group-hover:underline">{t('app.feed.open')} →</span>
      </span>
    </button>
  )
}

/**
 * Page one of /write: every story from the last three days, filtered, in a
 * grid of twelve a page. Picking one opens page two (the writer).
 */
export default function StoryFeed({
  stories, loading, error, category, onCategory, issue, onIssue, page, onPage, written, onSelect,
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const topRef = useRef(null)
  const total = Math.max(1, Math.ceil(stories.length / PAGE_SIZE))
  const current = Math.min(Math.max(1, page), total)
  const shown = stories.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  // Group the page's stories under day headings, newest first.
  const groups = useMemo(() => {
    const out = []
    for (const s of shown) {
      const key = dayKey(s.date)
      if (!out.length || out.at(-1).key !== key) out.push({ key, label: dayLabel(s.date, t, lang), items: [] })
      out.at(-1).items.push(s)
    }
    return out
  }, [shown, t, lang])

  // A new page starts at the top of the feed, not where the old one ended.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    topRef.current?.scrollIntoView({ block: 'start' })
  }, [current])

  const go = (n) => onPage(Math.min(Math.max(1, n), total))

  return (
    <section ref={topRef} aria-labelledby="feed-h" className="flex scroll-mt-24 flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="feed-h" className="hd m-0 text-[30px] leading-none font-semibold">{t('app.feed.title')}</h2>
          <p className="m-0 text-[15px] text-muted">{t('app.feed.sub', { count: stories.length })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label={t('app.write.filterLabel')} className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((c) => (
              <Pill key={c} selected={category === c} onClick={() => onCategory(c)} className={category === c ? '' : 'border-ink! bg-transparent! hover:bg-paper-2!'}>
                {t(`app.write.filters.${c}`)}
              </Pill>
            ))}
          </div>
          <label className="flex items-center gap-3">
            <span className="shrink-0 text-[14px] font-semibold text-ink-2">{t('app.write.topic')}</span>
            <Select value={issue || ''} onChange={(e) => onIssue(e.target.value || null)} className="h-11! min-w-48 text-[15px]!">
              <option value="">{t('app.write.allTopics')}</option>
              {ISSUES.map((i) => (
                <option key={i.slug} value={i.slug}>{t(`issues.${i.slug}.title`)}</option>
              ))}
            </Select>
          </label>
        </div>
      </div>

      {loading ? (
        <ul aria-busy="true" aria-label={t('app.write.loadingStories')} className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5 p-0">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="app-shimmer flex h-[220px] flex-col gap-3 rounded-[24px] border-[1.5px] border-line bg-card p-6">
              <span className="h-5 w-1/4 rounded-full bg-paper-2" />
              <span className="h-5 w-11/12 rounded-full bg-paper-2" />
              <span className="h-4 w-full rounded-full bg-paper-2" />
              <span className="h-4 w-2/3 rounded-full bg-paper-2" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <p role="alert" className="m-0 rounded-[24px] border-[1.5px] border-critical bg-card p-5 text-critical">{error}</p>
      ) : stories.length === 0 ? (
        <p className="m-0 rounded-[24px] border-[1.5px] border-dashed border-line p-6 text-muted">{t('app.write.noStories')}</p>
      ) : (
        <>
          {groups.map((g) => (
            <div key={g.key} className="flex flex-col gap-3">
              <h3 className="m-0 flex items-center gap-3 font-mono text-[13px] tracking-[.08em] text-muted uppercase">
                {g.label}
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
              </h3>
              <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5 p-0">
                {g.items.map((s) => (
                  <li key={s.id}>
                    <FeedCard story={s} written={Boolean(written[s.id])} onSelect={onSelect} />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {total > 1 && (
            <nav aria-label={t('app.feed.pages')} className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => go(current - 1)}
                disabled={current === 1}
                className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-ink px-4 text-[14px] font-semibold disabled:opacity-40"
              >
                ← {t('app.feed.prev')}
              </button>
              {pageItems(current, total).map((item, i) =>
                item === '…' ? (
                  <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => go(item)}
                    aria-current={item === current ? 'page' : undefined}
                    aria-label={t('app.feed.pageN', { n: item })}
                    className={cx(
                      'inline-flex size-11 items-center justify-center rounded-full font-mono text-[14px] font-semibold',
                      item === current ? 'bg-ink text-paper' : 'border-[1.5px] border-line hover:border-ink',
                    )}
                  >
                    {item}
                  </button>
                ),
              )}
              <button
                type="button"
                onClick={() => go(current + 1)}
                disabled={current === total}
                className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-ink px-4 text-[14px] font-semibold disabled:opacity-40"
              >
                {t('app.feed.next')} →
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
