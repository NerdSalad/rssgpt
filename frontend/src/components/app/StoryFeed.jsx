import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { storyMatchesIssue } from '../../api'
import { ISSUES } from '../../data/issues'
import { PARTY } from '../../data/partyRoles'
import { cx, Icons, Select } from '../sb'

export const TABS = ['own', 'opposition', 'general']
export const PAGE_SIZE = 12
const VIEW_KEY = 'rssgpt.feedView'

const dayKey = (d) => (d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : '')

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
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

function DocIcon({ press }) {
  return press ? (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg>
  ) : (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M8 13h8M8 17h5" /></svg>
  )
}

function FeedCard({ story, view, written, onSelect }) {
  const { t, i18n } = useTranslation()
  const press = story.contentType === 'press_conference'
  const date = story.date
    ? new Intl.DateTimeFormat(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(story.date)
    : story.time
  const accent = story.category === 'opposition' ? 'border-l-ink' : story.category === 'own' ? 'border-l-saffron' : 'border-l-khaki'
  return (
    <button
      type="button"
      onClick={() => onSelect(story)}
      className={cx(
        'app-lift group flex h-full w-full flex-col rounded-[24px] border-[1.5px] border-l-[5px] border-line bg-card text-left text-ink transition-colors duration-300 hover:border-ink',
        accent,
        view === 'list' ? 'gap-2.5 px-6 py-5' : 'gap-4 p-6 sm:p-7',
      )}
    >
      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[13px] font-semibold tracking-[.12em] text-muted uppercase">
          <DocIcon press={press} />
          {press ? t('app.storyDetail.pressConference') : t('app.storyDetail.news')}
        </span>
        {story.tag && (
          <span className="inline-flex min-h-8 max-w-full items-center truncate rounded-full border-[1.5px] border-saffron-deep/40 bg-saffron-tint/60 px-3 text-[14px] font-semibold text-saffron-deep">
            {story.tag}
          </span>
        )}
      </span>
      <span className={cx('font-serif font-bold', view === 'list' ? 'text-[21px] leading-[1.5]' : 'text-[23px] leading-[1.5] sm:text-[25px]')}>
        {story.headline}
      </span>
      {story.summary && (
        <span className={cx('font-serif text-[18px] leading-[1.9] text-ink-2', view === 'list' ? 'line-clamp-2' : 'line-clamp-3')}>
          {story.summary}
        </span>
      )}
      <span className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="flex flex-wrap items-center gap-3 text-[15px] text-muted">
          <span>{story.source}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[14px]">{date}</span>
          {written && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-success">
              <span aria-hidden="true" className="size-2 rounded-full bg-success" />
              {t('app.feed.writtenToday')}
            </span>
          )}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-saffron-deep group-hover:underline">
          <Icons.Spark size={16} />
          {t('app.feed.open')}
        </span>
      </span>
    </button>
  )
}

function TabCard({ id, active, count, onClick, icon }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'flex min-w-0 flex-1 basis-[260px] items-center gap-4 rounded-[22px] border-[1.5px] px-5 py-4 text-left transition-colors duration-300',
        active ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-ink',
      )}
    >
      <span className={cx('grid size-12 shrink-0 place-items-center rounded-2xl', active ? 'bg-saffron text-ink' : 'bg-paper-2 text-ink-2')}>{icon}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex items-center gap-2 text-[18px] font-semibold">
          {t(`app.feed.tabs.${id}`)}
          <span className={cx('rounded-full px-2 font-mono text-[13px]', active ? 'bg-dark-line text-dark-text' : 'bg-paper-2 text-ink-2')}>{count}</span>
        </span>
        <span className={cx('truncate text-[15px]', active ? 'text-dark-muted' : 'text-muted')}>{t(`app.feed.tabs.${id}Body`)}</span>
      </span>
    </button>
  )
}

const TAB_ICONS = {
  own: <img src={PARTY.symbol} alt="" width="26" height="26" className="size-6.5 object-contain invert" />,
  opposition: (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17.5" cy="9" r="2.5" /><path d="M16 14.5a5 5 0 0 1 6 5.5" /></svg>
  ),
  general: (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
  ),
}

/**
 * Page one of /write, laid out like AmbedkarGPT's feed: search and filters,
 * the party header, party / opposition / general tabs with counts, then the
 * headlines grouped by day, twelve a page.
 */
export default function StoryFeed({ stories, loading, error, tab, onTab, issue, onIssue, page, onPage, written, onSelect }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const topRef = useRef(null)
  const filterId = useId()
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [sort, setSort] = useState('latest')
  const [day, setDay] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(Boolean(issue))
  const [view, setView] = useState(readView)

  const changeView = (v) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // Remembered for the session only.
    }
  }
  const resetPage = () => onPage(1)

  const counts = useMemo(() => {
    const c = { own: 0, opposition: 0, general: 0 }
    for (const s of stories) c[s.category] = (c[s.category] || 0) + 1
    return c
  }, [stories])

  const days = useMemo(() => {
    const seen = new Map()
    for (const s of stories) if (s.date && !seen.has(dayKey(s.date))) seen.set(dayKey(s.date), s.date)
    return [...seen.entries()]
  }, [stories])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = stories.filter(
      (s) =>
        s.category === tab &&
        (type === 'all' || s.contentType === type) &&
        (!day || dayKey(s.date) === day) &&
        (!issue || storyMatchesIssue(s, issue)) &&
        (!needle || `${s.headline} ${s.summary} ${s.tag}`.toLowerCase().includes(needle)),
    )
    const time = (s) => s.date?.getTime() ?? 0
    return list.sort((a, b) => (sort === 'latest' ? time(b) - time(a) : time(a) - time(b)))
  }, [stories, tab, type, day, issue, query, sort])

  const total = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(Math.max(1, page), total)
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const dayLabel = (d) =>
    new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' }).format(d)
  const groups = useMemo(() => {
    const out = []
    for (const s of shown) {
      const key = dayKey(s.date)
      if (!out.length || out.at(-1).key !== key) out.push({ key, date: s.date, items: [] })
      out.at(-1).items.push(s)
    }
    return out
  }, [shown])
  const perDay = useMemo(() => {
    const m = {}
    for (const s of filtered) m[dayKey(s.date)] = (m[dayKey(s.date)] || 0) + 1
    return m
  }, [filtered])

  // Only an actual page change scrolls (not the first render, which React's
  // StrictMode runs twice in development).
  const lastPage = useRef(current)
  useEffect(() => {
    if (lastPage.current === current) return
    lastPage.current = current
    topRef.current?.scrollIntoView({ block: 'start' })
  }, [current])

  const go = (n) => onPage(Math.min(Math.max(1, n), total))
  const anyFilter = Boolean(query || type !== 'all' || day || issue)
  const clear = () => {
    setQuery('')
    setType('all')
    setDay('')
    onIssue(null)
    resetPage()
  }

  return (
    <section aria-labelledby="feed-h" className="flex flex-col gap-6">
      {/* Search and filters */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-14 min-w-0 flex-[1_1_320px] items-center gap-3 rounded-full border-[1.5px] border-line bg-card px-5 focus-within:border-saffron focus-within:shadow-[0_0_0_4px_var(--color-saffron-tint)]">
          <Icons.Search size={20} className="shrink-0 text-muted" />
          <span className="sr-only-sb">{t('app.feed.search')}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              resetPage()
            }}
            placeholder={t('app.feed.search')}
            className="h-full min-w-0 flex-1 bg-transparent text-[18px] text-ink outline-none placeholder:text-muted"
          />
        </label>
        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls={filterId}
          onClick={() => setFiltersOpen((o) => !o)}
          className={cx(
            'inline-flex min-h-14 items-center gap-2 rounded-full border-[1.5px] px-6 text-[17px] font-semibold',
            filtersOpen || issue || day ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-ink',
          )}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 5h18l-7 8v6l-4 2v-8z" /></svg>
          {t('app.feed.filter')}
        </button>
      </div>
      {filtersOpen && (
        <div id={filterId} className="flex flex-wrap items-end gap-4 rounded-[22px] border-[1.5px] border-line bg-card p-5">
          <label className="flex min-w-56 flex-1 flex-col gap-2">
            <span className="text-[15px] font-semibold text-ink-2">{t('app.feed.topic')}</span>
            <Select value={issue || ''} onChange={(e) => { onIssue(e.target.value || null); resetPage() }} className="text-[17px]!">
              <option value="">{t('app.write.allTopics')}</option>
              {ISSUES.map((i) => <option key={i.slug} value={i.slug}>{t(`issues.${i.slug}.title`)}</option>)}
            </Select>
          </label>
          <label className="flex min-w-56 flex-1 flex-col gap-2">
            <span className="text-[15px] font-semibold text-ink-2">{t('app.feed.date')}</span>
            <Select value={day} onChange={(e) => { setDay(e.target.value); resetPage() }} className="text-[17px]!">
              <option value="">{t('app.feed.allDates')}</option>
              {days.map(([key, d]) => <option key={key} value={key}>{dayLabel(d)}</option>)}
            </Select>
          </label>
          {anyFilter && (
            <button type="button" onClick={clear} className="min-h-14 px-2 text-[16px] font-semibold text-saffron-deep underline underline-offset-4">
              {t('app.feed.clear')}
            </button>
          )}
        </div>
      )}

      {/* Party header */}
      <div className="flex items-center justify-center gap-5 rounded-[26px] border-[1.5px] border-line bg-[linear-gradient(135deg,#FBE3D2_0%,#FBF8F2_55%,#E7F1E6_100%)] px-6 py-6">
        <span className="grid size-[72px] shrink-0 place-items-center rounded-2xl bg-ink shadow-[0_10px_24px_rgba(21,18,14,.18)]">
          <img src={PARTY.symbol} alt="" width="46" height="46" className="size-[46px] object-contain" />
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="hd text-[clamp(26px,3vw,36px)] leading-none">{t('app.feed.partyName')}</span>
          <span className="text-[17px] text-ink-2">{t('app.feed.partyTag')}</span>
        </span>
      </div>

      {/* Party / opposition / general */}
      <div role="tablist" aria-label={t('app.write.filterLabel')} className="flex flex-wrap gap-3">
        {TABS.map((id) => (
          <TabCard key={id} id={id} active={tab === id} count={counts[id] || 0} icon={TAB_ICONS[id]} onClick={() => onTab(id)} />
        ))}
      </div>

      {/* Headlines bar */}
      <div ref={topRef} className="flex scroll-mt-24 flex-wrap items-end justify-between gap-4 pt-2">
        <div className="flex flex-col gap-2">
          <span aria-hidden="true" className="h-1 w-16 rounded-full bg-saffron" />
          <h2 id="feed-h" className="hd m-0 text-[clamp(40px,4.5vw,56px)] leading-none">{t('app.feed.title')}</h2>
          <p className="m-0 text-[17px] text-muted">{t('app.feed.sub')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[17px] text-ink-2"><strong>{filtered.length}</strong> {t('app.feed.count', { count: filtered.length }).replace(/^\d+\s*/, '')}</span>
          <label className="sr-only-sb" htmlFor="feed-type">{t('app.feed.type')}</label>
          <Select id="feed-type" value={type} onChange={(e) => { setType(e.target.value); resetPage() }} className="h-12! min-w-44 rounded-full! text-[16px]!">
            {['all', 'news', 'press_conference'].map((k) => <option key={k} value={k}>{t(`app.feed.types.${k}`)}</option>)}
          </Select>
          <label className="sr-only-sb" htmlFor="feed-sort">{t('app.feed.sort')}</label>
          <Select id="feed-sort" value={sort} onChange={(e) => { setSort(e.target.value); resetPage() }} className="h-12! min-w-40 rounded-full! text-[16px]!">
            <option value="latest">{t('app.feed.latest')}</option>
            <option value="oldest">{t('app.feed.oldest')}</option>
          </Select>
          <div role="radiogroup" aria-label={t('app.feed.view')} className="inline-flex rounded-full border-[1.5px] border-line bg-card p-1">
            {[['list', <Icons.List key="l" size={20} />], ['grid', <svg key="g" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>]].map(([v, icon]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                aria-label={t(`app.feed.${v}`)}
                onClick={() => changeView(v)}
                className={cx('grid size-11 place-items-center rounded-full', view === v ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2')}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <ul aria-busy="true" aria-label={t('app.write.loadingStories')} className="m-0 grid list-none grid-cols-1 gap-5 p-0 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="app-shimmer flex h-[260px] flex-col gap-4 rounded-[24px] border-[1.5px] border-line bg-card p-7">
              <span className="h-5 w-1/3 rounded-full bg-paper-2" />
              <span className="h-6 w-11/12 rounded-full bg-paper-2" />
              <span className="h-5 w-full rounded-full bg-paper-2" />
              <span className="h-5 w-2/3 rounded-full bg-paper-2" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <p role="alert" className="m-0 rounded-[24px] border-[1.5px] border-critical bg-card p-5 text-[17px] text-critical">{error}</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-[24px] border-[1.5px] border-dashed border-line p-7 text-[17px] text-muted">
          {stories.length === 0 ? t('app.write.noStories') : t('app.feed.noMatch')}
          {anyFilter && (
            <button type="button" onClick={clear} className="min-h-11 font-semibold text-saffron-deep underline underline-offset-4">{t('app.feed.clear')}</button>
          )}
        </div>
      ) : (
        <>
          {groups.map((g) => (
            <div key={g.key} className="flex flex-col gap-4">
              <h3 className="m-0 flex items-center gap-3 font-mono text-[15px] font-semibold tracking-[.1em] text-muted uppercase">
                {g.date ? dayLabel(g.date) : ''}
                <span className="font-normal">{perDay[g.key]}</span>
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
              </h3>
              <ul className={cx('m-0 list-none gap-5 p-0', view === 'list' ? 'flex flex-col' : 'grid grid-cols-1 lg:grid-cols-2')}>
                {g.items.map((s) => (
                  <li key={s.id}>
                    <FeedCard story={s} view={view} written={Boolean(written[s.id])} onSelect={onSelect} />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {total > 1 && (
            <nav aria-label={t('app.feed.pages')} className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button type="button" onClick={() => go(current - 1)} disabled={current === 1} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink px-5 text-[16px] font-semibold disabled:opacity-40">
                ← {t('app.feed.prev')}
              </button>
              {pageItems(current, total).map((item, i) =>
                item === '…' ? (
                  <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-[16px] text-muted">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => go(item)}
                    aria-current={item === current ? 'page' : undefined}
                    aria-label={t('app.feed.pageN', { n: item })}
                    className={cx(
                      'inline-flex size-12 items-center justify-center rounded-full font-mono text-[16px] font-semibold',
                      item === current ? 'bg-ink text-paper' : 'border-[1.5px] border-line hover:border-ink',
                    )}
                  >
                    {item}
                  </button>
                ),
              )}
              <button type="button" onClick={() => go(current + 1)} disabled={current === total} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink px-5 text-[16px] font-semibold disabled:opacity-40">
                {t('app.feed.next')} →
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
