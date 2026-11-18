import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { storyMatchesIssue } from '../../api'
import { ISSUES } from '../../data/issues'
import { PARTY } from '../../data/partyRoles'
import { cx, Icons } from '../sb'
import useMediaQuery from './useMediaQuery.js'
import WriteRail from './WriteRail.jsx'
import { CAT, dayKey, PAGE_SIZE, radioKeys, TABS, WHEN } from './feedShared.jsx'
import Greeting from './Greeting.jsx'
import LevelBar from './LevelBar.jsx'
import { regionName } from '../../data/regions'

export { PAGE_SIZE, TABS }

const VIEW_KEY = 'rss.view'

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

const GridIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>
)
const FilterIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 5h18l-7 8v6l-4 2v-8z" /></svg>
)
const TopicTag = ({ story, cat, dark, big = false, className = 'max-w-[60%]' }) => {
  const { t } = useTranslation()
  const label = story.tag || (story.contentType === 'press_conference' ? t('app.storyDetail.pressConference') : t('app.storyDetail.news'))
  return (
    <span
      className={cx('inline-block truncate rounded-full font-semibold', big ? 'px-3 py-1 text-[15px] leading-tight' : 'px-2.5 py-0.5 text-[12.5px]', className)}
      style={dark ? { background: cat.btn, color: '#fff' } : { background: cat.tint, color: cat.deep }}
    >
      {label}
    </span>
  )
}

/** "Write post →", stretched over its card so the whole card opens the story. */
function WriteButton({ story, onSelect, bg, fg, round = false, stretch = true }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      onClick={() => onSelect(story)}
      aria-label={`${t('app.feed.cta')}: ${story.headline}`}
      className={cx(
        'feed-cta inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold',
        round ? 'size-[42px]' : 'h-10 px-4 text-[14.5px]',
        stretch && 'after:absolute after:inset-0 after:rounded-[inherit] after:content-[""]',
      )}
      style={{ background: bg, color: fg }}
    >
      {round ? <Icons.Pen size={18} className="feed-arrow" /> : <>{t('app.feed.cta')} <Icons.ArrowRight size={16} className="feed-arrow" /></>}
    </button>
  )
}

/** Who spoke: the press conference's or the speech's main speaker. */
function Speaker({ story, className }) {
  const { t } = useTranslation()
  if (!story.speaker) return null
  return (
    <span className={cx('inline-flex min-w-0 items-center gap-1.5 font-semibold', className)} title={t('app.feed.speaker', { name: story.speaker })}>
      <Icons.Mic size={15} className="shrink-0" />
      <span className="sr-only-sb">{t('app.feed.speakerSr')}</span>
      <span className="truncate">{story.speaker}</span>
    </span>
  )
}

function Written({ big = false }) {
  const { t } = useTranslation()
  return (
    <span className={cx('inline-flex items-center gap-1.5 font-semibold text-success', big ? 'text-[15px]' : 'text-[13px]')}>
      <span aria-hidden="true" className="size-2 rounded-full bg-success" />
      {t('app.feed.writtenToday')}
    </span>
  )
}

/** A grid card; the first story of the first page is the ink lead card. */
function GridCard({ story, lead, written, onSelect, i }) {
  const { t } = useTranslation()
  const cat = CAT[story.category] || CAT.own
  if (lead) {
    return (
      <li
        className="feed-rise feed-card feed-lead relative col-span-2 flex flex-col overflow-hidden rounded-[22px] bg-ink text-paper"
        style={{ '--i': i, '--cat': cat.c, backgroundImage: `radial-gradient(520px 280px at 100% 0%, ${cat.c}66, transparent 70%)` }}
      >
        <span aria-hidden="true" className="feed-bar h-1.5 shrink-0" style={{ background: `linear-gradient(90deg, ${cat.c}, ${cat.lead})` }} />
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
          <span className="flex items-center gap-2">
            <TopicTag story={story} cat={cat} dark big />
            <span className="rounded-full bg-[#F5A524] px-3 py-1 text-[15px] leading-tight font-semibold text-ink">{t('app.feed.top')}</span>
            <span className="truncate text-[15px] text-[#CFC4B4]">{story.source}</span>
          </span>
          <span className="feed-hl line-clamp-3 pb-1 font-serif text-[26px] font-bold">{story.headline}</span>
          <Speaker story={story} className="text-[15px] text-[#F5A524]" />
          <span className="mt-auto flex items-center gap-3">
            <WriteButton story={story} onSelect={onSelect} bg={cat.lead} fg="#15120E" />
            <span className="ml-auto">{written && <Written big />}</span>
          </span>
        </div>
      </li>
    )
  }
  return (
    <li className="feed-rise feed-card relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-card" style={{ '--i': i, '--cat': cat.c, '--cat-deep': cat.deep }}>
      <span aria-hidden="true" className="feed-bar h-1.5 shrink-0" style={{ background: cat.c }} />
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
        <span className="flex items-center gap-2">
          <TopicTag story={story} cat={cat} big />
          <span className="truncate text-[15px] text-muted">{story.source}</span>
        </span>
        <span className="feed-hl line-clamp-4 pb-1 font-serif text-[19px] font-bold">{story.headline}</span>
        <Speaker story={story} className="text-[14.5px]" />
        <span className="mt-auto flex items-center gap-3">
          <WriteButton story={story} onSelect={onSelect} bg={cat.btn} fg="#fff" />
          <span className="ml-auto">{written && <Written big />}</span>
        </span>
      </div>
    </li>
  )
}

function ListRow({ story, written, onSelect, i }) {
  const cat = CAT[story.category] || CAT.own
  return (
    <li className="feed-rise feed-row relative flex min-h-[66px] items-center gap-4 border-b border-[#E6DED0] pr-4 pl-0 last:border-b-0" style={{ '--i': i, '--cat': cat.c, '--cat-tint': cat.tint, '--cat-deep': cat.deep }}>
      <span aria-hidden="true" className="feed-rowbar w-1.5 self-stretch" style={{ background: cat.c }} />
      <span className="flex w-[120px] shrink-0"><TopicTag story={story} cat={cat} big className="max-w-full text-center" /></span>
      <span className="feed-hl min-w-0 flex-1 truncate py-2 font-serif text-[18px] font-bold">{story.headline}</span>
      <Speaker story={story} className="max-w-[180px] shrink-0 text-[14px] text-muted" />
      {written && <Written big />}
      <WriteButton story={story} onSelect={onSelect} bg={cat.btn} fg="#fff" />
    </li>
  )
}

/** Phone: the lead in ink at full width, the rest compact with a round button. */
function PhoneCard({ story, lead, written, onSelect, i }) {
  const { t } = useTranslation()
  const cat = CAT[story.category] || CAT.own
  if (lead) {
    return (
      <li
        className="feed-rise feed-card feed-lead relative col-span-full flex flex-col gap-3 overflow-hidden rounded-[20px] bg-ink p-4 pt-5 text-paper"
        style={{ '--i': i, '--cat': cat.c, backgroundImage: `radial-gradient(360px 220px at 100% 0%, ${cat.c}66, transparent 70%)` }}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${cat.c}, ${cat.lead})` }} />
        <span className="flex items-center gap-2">
          <TopicTag story={story} cat={cat} dark />
          <span className="rounded-full bg-[#F5A524] px-2.5 py-0.5 text-[12px] font-semibold text-ink">{t('app.feed.top')}</span>
        </span>
        <span className="feed-hl line-clamp-3 font-serif text-[18px] font-bold">{story.headline}</span>
        <Speaker story={story} className="text-[14px] text-[#F5A524]" />
        <span className="flex items-center gap-3">
          <WriteButton story={story} onSelect={onSelect} bg={cat.lead} fg="#15120E" />
          <span className="ml-auto">{written && <Written />}</span>
        </span>
      </li>
    )
  }
  return (
    <li className="feed-rise feed-card relative flex items-center gap-3 overflow-hidden rounded-[18px] border border-line bg-card py-3 pr-3 pl-4" style={{ '--i': i, '--cat': cat.c, '--cat-deep': cat.deep }}>
      <span aria-hidden="true" className="feed-sidebar absolute inset-y-0 left-0 w-[5px]" style={{ background: cat.c }} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center gap-2">
          <TopicTag story={story} cat={cat} />
          {written && <Written />}
        </span>
        <span className="feed-hl line-clamp-2 font-serif text-[15.5px] font-bold">{story.headline}</span>
        <Speaker story={story} className="text-[13px] text-muted" />
      </span>
      <WriteButton story={story} onSelect={onSelect} bg={cat.btn} fg="#fff" round />
    </li>
  )
}

/** Phone filter sheet: a modal bottom sheet with a focus trap. */
function FilterSheet({ open, onClose, children }) {
  const ref = useRef(null)
  const startY = useRef(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    ref.current?.querySelector('button')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !ref.current) return
      const items = [...ref.current.querySelectorAll('button, [href], select, input')].filter((el) => !el.disabled)
      if (!items.length) return
      const first = items[0]
      const last = items.at(-1)
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end">
      <div className="feed-backdrop absolute inset-0 bg-[rgba(21,18,14,.55)]" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-h"
        className="feed-sheet relative max-h-[88dvh] w-full overflow-y-auto rounded-t-[28px] bg-card px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]"
        onTouchStart={(e) => (startY.current = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          if (startY.current !== null && e.changedTouches[0].clientY - startY.current > 80) onClose()
          startY.current = null
        }}
      >
        <span aria-hidden="true" className="mx-auto mb-4 block h-1 w-11 rounded-full bg-line" />
        {children}
      </div>
    </div>,
    document.body,
  )
}

function Chip({ on, onClick, children, role = 'radio', tabIndex }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'radio' ? on : undefined}
      aria-pressed={role === 'button' ? on : undefined}
      tabIndex={tabIndex}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-semibold',
        on ? 'border-ink bg-ink text-paper' : 'border-line bg-transparent text-ink hover:border-ink',
      )}
    >
      {children}
    </button>
  )
}

/**
 * Page one of /write (Addendum 3 A): the rail on the left (desktop) or one
 * ink block (phone), then the title row, the trending band, the headlines
 * line and the stories, twelve a page, the first as the lead card.
 */
export default function StoryFeed({ stories, loading, error, tab, onTab, level = 'national', onLevel, region: regionParam, onRegion, userState = '', issue, onIssue, page, onPage, written, onSelect, recent = [], quota }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const topRef = useRef(null)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [sort, setSort] = useState('latest')
  const [whenChoice, setWhenChoice] = useState(null)
  const [view, setView] = useState(readView)
  const [sheetOpen, setSheetOpen] = useState(false)

  const changeView = (v) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // Remembered for the session only.
    }
  }
  const resetPage = () => onPage(1)

  const todayKey = dayKey(new Date())
  const yesterdayKey = dayKey(new Date(Date.now() - 86_400_000))

  // The states with state-unit stories, most first. The writer's own state is
  // the default when it has any; otherwise every state.
  const stateStories = useMemo(() => stories.filter((s) => s.scope === 'state' && s.region), [stories])
  const regionList = useMemo(() => {
    const by = {}
    for (const s of stateStories) if (s.category === tab) by[s.region] = (by[s.region] || 0) + 1
    // A state with stories only on the other tab still gets its chip (at 0).
    for (const s of stateStories) by[s.region] ??= 0
    return Object.entries(by).map(([r, count]) => ({ region: r, count })).sort((a, b) => b.count - a.count || a.region.localeCompare(b.region))
  }, [stateStories, tab])
  const ownStateListed = stateStories.some((s) => s.region === userState)
  const region = regionParam && (regionParam === 'all' || stateStories.some((s) => s.region === regionParam))
    ? regionParam
    : ownStateListed ? userState : 'all'
  const inLevel = (s) => (s.scope || 'national') === level && (level === 'national' || region === 'all' || s.region === region)

  // Everything by default ('All'); Yesterday and Today narrow it.
  const levelStories = useMemo(() => stories.filter(inLevel), // eslint-disable-line react-hooks/exhaustive-deps
    [stories, level, region])
  const when = whenChoice || 'week'
  const inWhen = (s) => when === 'week' || dayKey(s.date) === (when === 'today' ? todayKey : yesterdayKey)

  // Rail and tab counts are for the level and state in view.
  const counts = useMemo(() => {
    const c = { own: 0, opposition: 0, general: 0 }
    for (const s of levelStories) if (inWhen(s)) c[s.category] = (c[s.category] || 0) + 1
    return c
    // inWhen reads `when` and the day keys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelStories, when, todayKey, yesterdayKey])
  // The switch's counts are for the tab in view, across every state.
  const levelCounts = useMemo(() => {
    const c = { national: 0, state: 0 }
    for (const s of stories) if (s.category === tab && inWhen(s)) c[s.scope === 'state' ? 'state' : 'national'] += 1
    return c
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories, tab, when, todayKey, yesterdayKey])
  const regionsShown = useMemo(() => regionList.map((r) => ({
    ...r,
    count: stateStories.filter((s) => s.region === r.region && s.category === tab && inWhen(s)).length,
  })), // eslint-disable-next-line react-hooks/exhaustive-deps
  [regionList, stateStories, tab, when, todayKey, yesterdayKey])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = stories.filter(
      (s) =>
        s.category === tab &&
        inLevel(s) &&
        inWhen(s) &&
        (type === 'all' || s.contentType === type) &&
        (!issue || storyMatchesIssue(s, issue)) &&
        (!needle || `${s.headline} ${s.summary} ${(s.tags || []).join(' ')}`.toLowerCase().includes(needle)),
    )
    const time = (s) => s.date?.getTime() ?? 0
    return list.sort((a, b) => (sort === 'latest' ? time(b) - time(a) : time(a) - time(b)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories, tab, level, region, type, issue, query, sort, when, todayKey, yesterdayKey])


  const total = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(Math.max(1, page), total)
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  // Day dividers only when more than one day is in view.
  const dayLabel = (d) => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' }).format(d)
  const groups = useMemo(() => {
    if (when === 'today') return [{ key: 'all', date: null, items: shown }]
    const out = []
    for (const s of shown) {
      const key = dayKey(s.date)
      if (!out.length || out.at(-1).key !== key) out.push({ key, date: s.date, items: [] })
      out.at(-1).items.push(s)
    }
    return out
  }, [shown, when])

  const lastPage = useRef(current)
  useEffect(() => {
    if (lastPage.current === current) return
    lastPage.current = current
    topRef.current?.scrollIntoView({ block: 'start' })
  }, [current])

  const go = (n) => onPage(Math.min(Math.max(1, n), total))
  const anyFilter = Boolean(query || type !== 'all' || issue || whenChoice)
  const clear = () => {
    setQuery('')
    setType('all')
    setWhenChoice(null)
    onIssue(null)
    resetPage()
  }
  const pickWhen = (w) => {
    setWhenChoice(w)
    resetPage()
  }

  const cat = CAT[tab] || CAT.own
  const dateline = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())
  const countText = t('app.feed.count', { count: filtered.length })
  const replay = `${tab}-${level}-${region}-${when}-${view}-${issue}-${type}-${current}-${sort}`

  const levelProps = {
    level,
    onLevel: (v) => {
      setWhenChoice(null)
      onLevel(v)
    },
    levelCounts,
    region,
    onRegion: (r) => {
      setWhenChoice(null)
      onRegion(r)
    },
    regions: regionsShown,
    userState,
  }
  const h1 = (
    <h1 className={cx('hd feed-h1 m-0 leading-none', isDesktop ? 'text-[34px] min-[1280px]:text-[42px]' : 'sr-only-sb')}>
      {t('app.write.h1a')} <span className="text-saffron">{t('app.write.h1b')}</span> {t('app.write.h1c')}
    </h1>
  )

  const search = (
    <label
      className={cx(
        'flex min-w-[150px] items-center gap-2.5 rounded-full border-[1.5px] border-line bg-card px-4 focus-within:border-saffron focus-within:shadow-[0_0_0_4px_var(--color-saffron-tint)]',
        isDesktop ? 'h-[46px] flex-[0_1_270px]' : 'h-11 flex-1',
      )}
    >
      <Icons.Search size={18} className="shrink-0 text-muted" />
      <span className="sr-only-sb">{t('app.feed.search')}</span>
      <input
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          resetPage()
        }}
        placeholder={t('app.feed.search')}
        className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted"
      />
    </label>
  )

  const headlines = (
    <div ref={topRef} className="flex min-h-[34px] scroll-mt-24 flex-wrap items-center gap-x-3 gap-y-1">
      <h2 id="feed-h" className="hd feed-cat m-0 text-[24px] leading-none sm:text-[28px]" style={{ color: cat.deep }}>
        {t(`app.feed.head.${tab}`)}
      </h2>
      {level === 'state' && (
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[13px] font-semibold">
          {region !== 'all' ? regionName(region, lang) : t('app.feed.levels.allRegions')}
        </span>
      )}
      <span className="feed-cat rounded-full px-2.5 py-0.5 font-mono text-[13px] font-semibold" style={{ background: cat.tint, color: cat.deep }}>
        {countText}
      </span>
      {isDesktop && <span className="text-[15px] text-muted">{t('app.feed.hint')}</span>}
      {isDesktop ? (
        <span className="ml-auto"><LevelBar {...levelProps} small part="switch" /></span>
      ) : (
        <span className="ml-auto font-mono text-[13px] text-muted">{dateline}</span>
      )}
      <span className="sr-only-sb" aria-live="polite">{loading ? '' : countText}</span>
    </div>
  )

  const levelBar = (
    <LevelBar
      level={level}
      onLevel={(v) => {
        setWhenChoice(null)
        onLevel(v)
      }}
      levelCounts={levelCounts}
      region={region}
      onRegion={(r) => {
        setWhenChoice(null)
        onRegion(r)
      }}
      regions={regionsShown}
      userState={userState}
      compact={!isDesktop}
    />
  )

  const pager = total > 1 && (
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
            className={cx('inline-flex size-12 items-center justify-center rounded-full font-mono text-[16px] font-semibold', item === current ? 'bg-ink text-paper' : 'border-[1.5px] border-line hover:border-ink')}
          >
            {item}
          </button>
        ),
      )}
      <button type="button" onClick={() => go(current + 1)} disabled={current === total} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink px-5 text-[16px] font-semibold disabled:opacity-40">
        {t('app.feed.next')} →
      </button>
    </nav>
  )

  const divider = (g) =>
    g.date && (
      <h3 className="m-0 flex items-center gap-3 font-mono text-[13px] font-semibold tracking-[.1em] text-muted uppercase">
        {dayLabel(g.date)}
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </h3>
    )

  let body
  if (loading) {
    body = (
      <ul aria-busy="true" aria-label={t('app.write.loadingStories')} className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 md:grid-cols-2 min-[1280px]:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="app-shimmer flex h-[200px] flex-col gap-4 rounded-[22px] border border-line bg-card p-5">
            <span className="h-5 w-1/3 rounded-full bg-paper-2" />
            <span className="h-5 w-11/12 rounded-full bg-paper-2" />
            <span className="h-5 w-2/3 rounded-full bg-paper-2" />
          </li>
        ))}
      </ul>
    )
  } else if (error) {
    body = <p role="alert" className="m-0 rounded-[22px] border-[1.5px] border-critical bg-card p-5 text-[17px] text-critical">{error}</p>
  } else if (filtered.length === 0) {
    body = (
      <div className="flex flex-col items-start gap-3 rounded-[22px] border-[1.5px] border-dashed border-line p-7 text-[17px] text-muted">
        {stories.length === 0 ? t('app.write.noStories') : t('app.feed.noMatch')}
        {anyFilter && <button type="button" onClick={clear} className="min-h-11 font-semibold text-saffron-deep underline underline-offset-4">{t('app.feed.clear')}</button>}
        {/* Nothing in this state for this tab: the other states may have some. */}
        {level === 'state' && region !== 'all' && levelCounts.state > 0 && (
          <button type="button" onClick={() => onRegion('all')} className="min-h-11 font-semibold text-saffron-deep underline underline-offset-4">
            {t('app.feed.levels.seeAll', { count: levelCounts.state })}
          </button>
        )}
      </div>
    )
  } else {
    let n = 0
    const leadId = current === 1 ? shown[0]?.id : null
    body = (
      <div key={replay} className="flex flex-col gap-3.5">
        {groups.map((g) => (
          <div key={g.key} className="flex flex-col gap-3.5">
            {divider(g)}
            {isDesktop && view === 'list' ? (
              <ul className="m-0 flex list-none flex-col overflow-hidden rounded-[22px] border border-line bg-card p-0">
                {g.items.map((s) => <ListRow key={s.id} story={s} written={Boolean(written[s.id])} onSelect={onSelect} i={n++} />)}
              </ul>
            ) : isDesktop ? (
              <ul className="m-0 grid list-none auto-rows-[minmax(236px,auto)] grid-cols-2 gap-3.5 p-0 min-[1280px]:grid-cols-3 min-[1680px]:grid-cols-4">
                {g.items.map((s) => <GridCard key={s.id} story={s} lead={s.id === leadId} written={Boolean(written[s.id])} onSelect={onSelect} i={n++} />)}
              </ul>
            ) : (
              <ul className={cx('m-0 grid list-none gap-2.5 p-0', view === 'grid' && 'md:grid-cols-2')}>
                {g.items.map((s) => <PhoneCard key={s.id} story={s} lead={s.id === leadId} written={Boolean(written[s.id])} onSelect={onSelect} i={n++} />)}
              </ul>
            )}
          </div>
        ))}
        {pager}
      </div>
    )
  }

  if (isDesktop) {
    return (
      <div className="grid grid-cols-[272px_minmax(0,1fr)] gap-6 px-8 pt-3 pb-4 min-[1280px]:grid-cols-[312px_minmax(0,1fr)]">
        <WriteRail
          tab={tab}
          onTab={onTab}
          counts={counts}
          when={when}
          onWhen={pickWhen}
          issue={issue}
          onIssue={(v) => {
            onIssue(v)
            resetPage()
          }}
          type={type}
          onType={(v) => {
            setType(v)
            resetPage()
          }}
          recent={recent}
          quota={quota}
        />
        <section aria-labelledby="feed-h" className="flex min-w-0 flex-col gap-3.5">
          <div className="flex h-[54px] items-center gap-3">
            <div className="min-w-0 flex-1">{h1}</div>
            {search}
            <label className="sr-only-sb" htmlFor="feed-sort">{t('app.feed.sort')}</label>
            <select
              id="feed-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value)
                resetPage()
              }}
              className="h-[46px] shrink-0 cursor-pointer rounded-full border-[1.5px] border-line bg-card px-4 text-[15px] text-ink outline-none focus-visible:border-saffron"
            >
              <option value="latest">{t('app.feed.latest')}</option>
              <option value="oldest">{t('app.feed.oldest')}</option>
            </select>
            <div role="group" aria-label={t('app.feed.view')} className="inline-flex h-[46px] shrink-0 items-center gap-0.5 rounded-full border-[1.5px] border-line bg-card p-1">
              {[['list', <Icons.List key="l" size={18} />], ['grid', <GridIcon key="g" />]].map(([v, icon]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  aria-label={t(`app.feed.${v}`)}
                  onClick={() => changeView(v)}
                  className={cx('grid size-9 place-items-center rounded-full', view === v ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2')}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>
          {headlines}
          <LevelBar {...levelProps} part="regions" />
          {body}
        </section>
      </div>
    )
  }

  // Phone and tablet.
  return (
    <section aria-labelledby="feed-h" className="flex flex-col gap-3.5 px-4 pt-3 pb-28">
      {h1}
      <div className="write-rail flex flex-col gap-3 rounded-[20px] p-3.5 text-paper">
        <Greeting compact />
        <div className="flex items-center gap-2.5">
          <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-[linear-gradient(140deg,#F07A1A,#B8470C)]">
            <img src={PARTY.symbol} alt="" width="22" height="22" className="size-[22px] object-contain" />
          </span>
          <span className={cx('min-w-0 flex-1 truncate font-display text-[19px] leading-none font-bold', lang === 'en' && 'uppercase')}>{t('app.feed.partyName')}</span>
          <span className="shrink-0 text-[12px] text-[#CFC4B4]">{t('app.feed.partyTag').split('·')[0].trim()}</span>
        </div>
        <div role="radiogroup" aria-label={t('app.feed.pick')} className="grid grid-cols-2 gap-2" onKeyDown={(e) => radioKeys(e, TABS, tab, onTab)}>
          {TABS.map((id) => {
            const on = tab === id
            const c = CAT[id]
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${t(`app.feed.tabs.${id}`)} ${counts[id] || 0}`}
                tabIndex={on ? 0 : -1}
                onClick={() => onTab(id)}
                className="rail-focus inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl px-1 text-[14px] font-semibold text-white"
                style={{ background: on ? c.btn : c.soft }}
              >
                <span className="truncate">{t(`app.feed.tabs.${id}`).split(' ')[0]}</span>
                <span className="rounded-full px-1.5 font-mono text-[12px]" style={on ? { background: '#15120E' } : { background: 'rgba(243,238,228,.12)' }}>{counts[id] || 0}</span>
              </button>
            )
          })}
        </div>
      </div>

      {levelBar}

      <div className="flex items-center gap-2.5">
        {search}
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          className="relative inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-4 text-[15px] font-semibold text-paper"
        >
          <FilterIcon />
          {t('app.feed.filters')}
          {anyFilter && <span aria-hidden="true" className="absolute top-1 right-1 size-2.5 rounded-full bg-[#F07A1A] shadow-[0_0_6px_#F07A1A]" />}
        </button>
      </div>
      {/* The date filter stays in view on phones; the rest is in the sheet. */}
      <div role="radiogroup" aria-label={t('app.feed.when')} className="grid grid-cols-3 gap-2" onKeyDown={(e) => radioKeys(e, WHEN, when, pickWhen)}>
        {WHEN.map((w) => (
          <Chip key={w} on={when === w} onClick={() => pickWhen(w)} tabIndex={when === w ? 0 : -1}>
            {w === 'week' ? t('app.feed.week') : t(`app.feed.${w}`)}
          </Chip>
        ))}
      </div>
      {headlines}
      {body}

      <FilterSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="sheet-h" className="hd m-0 text-[30px] leading-none">{t('app.feed.sheetTitle')}</h2>
          {anyFilter && (
            <button type="button" onClick={clear} className="min-h-11 px-1 text-[15px] font-semibold text-saffron-deep underline underline-offset-4">
              {t('app.feed.clearShort')}
            </button>
          )}
        </div>
        <div className="mt-5 flex flex-col gap-5">
          <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
            <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.feed.when')}</legend>
            <div role="radiogroup" aria-label={t('app.feed.when')} className="grid grid-cols-3 gap-2" onKeyDown={(e) => radioKeys(e, WHEN, when, pickWhen)}>
              {WHEN.map((w) => (
                <Chip key={w} on={when === w} onClick={() => pickWhen(w)} tabIndex={when === w ? 0 : -1}>
                  {w === 'week' ? t('app.feed.week') : t(`app.feed.${w}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.feed.topic')}</legend>
            <div className="flex flex-wrap gap-2">
              {ISSUES.map((i) => (
                <Chip
                  key={i.slug}
                  role="button"
                  on={issue === i.slug}
                  onClick={() => {
                    onIssue(issue === i.slug ? null : i.slug)
                    resetPage()
                  }}
                >
                  {t(`issues.${i.slug}.title`)}
                  {issue === i.slug && <Icons.Check size={16} />}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.feed.type')}</legend>
            <div className="flex flex-wrap gap-2">
              {['all', 'news', 'press_conference'].map((k) => (
                <Chip key={k} role="button" on={type === k} onClick={() => { setType(k); resetPage() }}>
                  {k === 'all' ? t('app.feed.allKinds') : t(`app.feed.types.${k}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.feed.order')}</legend>
            <div className="grid grid-cols-2 gap-2">
              <Chip role="button" on={sort === 'latest'} onClick={() => { setSort('latest'); resetPage() }}>{t('app.feed.latest')}</Chip>
              <Chip role="button" on={sort === 'oldest'} onClick={() => { setSort('oldest'); resetPage() }}>{t('app.feed.oldest')}</Chip>
            </div>
          </fieldset>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.feed.show')}</legend>
            <div className="grid grid-cols-2 gap-2">
              <Chip role="button" on={view === 'grid'} onClick={() => changeView('grid')}>{t('app.feed.cards')}</Chip>
              <Chip role="button" on={view === 'list'} onClick={() => changeView('list')}>{t('app.feed.list')}</Chip>
            </div>
          </fieldset>
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            className="min-h-14 w-full rounded-full bg-[#C2501A] text-[17px] font-semibold text-white"
          >
            {t('app.feed.showN', { count: filtered.length })}
          </button>
        </div>
      </FilterSheet>
    </section>
  )
}
