import { useEffect, useMemo, useRef, useState } from 'react'
import SchedulerStrip from '../scheduler/SchedulerStrip.jsx'
import '../scheduler/scheduler.css'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { storyMatchesIssue } from '../../api'
import { TOPIC_FILTERS } from '../../data/issues'
import { PARTY } from '../../data/partyRoles'
import { cx, Dropdown, Icons } from '../sb'
import useMediaQuery from './useMediaQuery.js'
import WriteRail from './WriteRail.jsx'
import { CAT, catFor, dayKey, PAGE_SIZE, radioKeys, TABS, WHEN, withTopFirst } from './feedShared.jsx'
import Greeting from './Greeting.jsx'
import TopStory from './TopStory.jsx'
import Pager from './Pager.jsx'
import { setCustomize } from './customize.js'
import LevelBar from './LevelBar.jsx'
import { regionName } from '../../data/regions'

export { PAGE_SIZE, TABS }

const VIEW_KEY = 'rss.view'

/** Akhand Bharat, a faint saffron silhouette fixed behind the feed (the paper alone looked bare). */
const MapBackdrop = () => <span aria-hidden="true" className="feed-map pointer-events-none fixed z-0 select-none" />

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

const GridIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>
)
const OPPOSITION_PARTY = { congress: { hi: 'कांग्रेस', en: 'Congress' }, samajwadi: { hi: 'सपा', en: 'SP' }, jansuraaj: { hi: 'जन सुराज', en: 'Jan Suraaj' } }

// Each party's mark, faint in a card's corner as Shri Ram is on the Sangh's
// cards: the BJP's lotus, the Congress hand, the SP's bicycle (public/party-symbols).
const PARTY_MARK = {
  bjp: { src: '/party-symbols/bjp.png', ratio: '384 / 347' },
  congress: { src: '/party-symbols/inc-hand.webp', ratio: '419 / 720' },
  samajwadi: { src: '/party-symbols/sp-cycle.webp', ratio: '686 / 412' },
}
function PartyMark({ story, color, dark = false, small = false }) {
  const mark = PARTY_MARK[story.category === 'own' ? 'bjp' : story.tenant]
  if (!mark || (story.category !== 'own' && story.category !== 'opposition')) return null
  return (
    <span
      aria-hidden="true"
      className={cx('party-mark pointer-events-none absolute right-3 bottom-2', small ? 'h-[58%] max-h-[84px]' : 'h-[54%] max-h-[150px]', dark && 'is-dark')}
      style={{ '--mark': `url('${mark.src}')`, aspectRatio: mark.ratio, background: color }}
    />
  )
}
const TopicTag = ({ story, cat, dark, big = false, className = 'max-w-[60%]' }) => {
  const { t } = useTranslation()
  const { i18n } = useTranslation()
  const label = story.tag || (story.contentType === 'press_conference' ? t('app.storyDetail.pressConference') : t('app.storyDetail.news'))
  // An opposition narrative names its party (Congress, SP); the BJP's never shows a label.
  const party = story.category === 'opposition' ? (OPPOSITION_PARTY[story.tenant] || {})[i18n.language === 'en' ? 'en' : 'hi'] : ''
  const size = big ? 'px-3 py-1 text-[15px] leading-tight' : 'px-2.5 py-0.5 text-[12.5px]'
  return (
    <>
      {party && (
        <span className={cx('mr-1.5 inline-block rounded-full border font-bold', size)} style={{ borderColor: dark ? '#fff6' : cat.deep, color: dark ? '#fff' : cat.deep }}>
          {party}
        </span>
      )}
      <span
        className={cx('inline-block truncate rounded-full font-semibold', size, className)}
        style={dark ? { background: cat.btn, color: '#fff' } : { background: cat.tint, color: cat.deep }}
      >
        {label}
      </span>
    </>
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

/** A line or two of what the story says, under its headline: easy to read, not faint. */
const Summary = ({ story, className }) =>
  story.summary && story.summary !== story.headline ? <p className={cx('m-0 leading-[1.5] text-ink-2 sm:leading-[1.65]', className)}>{story.summary}</p> : null

function Written({ big = false }) {
  const { t } = useTranslation()
  return (
    <span className={cx('inline-flex items-center gap-1.5 font-semibold text-success', big ? 'text-[15px]' : 'text-[13px]')}>
      <span aria-hidden="true" className="size-2 rounded-full bg-success" />
      {t('app.feed.writtenToday')}
    </span>
  )
}

/**
 * Column spans, out of 12 tracks, for one day's cards when the grid shows `cols` cards a row.
 * A card is one unit (the lead card two). The last row of a day is stretched so its cards
 * fill the width: two stories on a three-across row become two halves, not two thirds and a hole.
 * A story alone on its row keeps its normal width (a full-width lone card looked out of place).
 */
function rowSpans(units, cols) {
  const rows = []
  let row = []
  let used = 0
  for (const u of units) {
    const w = Math.min(u, cols)
    if (used + w > cols) { rows.push(row); row = []; used = 0 }
    row.push(w)
    used += w
  }
  if (row.length) rows.push(row)
  return rows.flatMap((r) => {
    const total = r.length === 1 ? cols : r.reduce((a, b) => a + b, 0)
    return r.map((w) => (w * 12) / total)
  })
}

/** A grid card; the first story of the first page is the lead: wider, a larger headline and a "Top" tag, in the same colours as the rest. */
function GridCard({ story, lead, written, onSelect, i, span }) {
  const { t } = useTranslation()
  const cat = catFor(story)
  return (
    <li className="feed-rise feed-card relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-card" style={{ '--i': i, '--cat': cat.c, '--cat-deep': cat.deep, gridColumn: `span ${span} / span ${span}` }}>
      <span aria-hidden="true" className="feed-bar h-1.5 shrink-0" style={{ background: cat.c }} />
      <PartyMark story={story} color={cat.deep} />
      <div className="relative flex min-h-0 flex-1 flex-col gap-3 p-5">
        <span className="flex items-center gap-2">
          <TopicTag story={story} cat={cat} big />
          {lead && <span className="rounded-full bg-[#F5A524] px-3 py-1 text-[15px] leading-tight font-semibold text-ink">{t('app.feed.top')}</span>}
        </span>
        <span className={cx('feed-hl pb-1 font-serif leading-[1.5] font-bold', lead ? 'line-clamp-3 text-[23px] sm:text-[31px]' : 'line-clamp-3 text-[20px] sm:text-[23px]')}>{story.headline}</span>
        <Summary story={story} className={lead ? 'line-clamp-2 text-[17px] sm:text-[20px]' : 'line-clamp-2 text-[16.5px] sm:text-[18.5px]'} />
        <Speaker story={story} className={lead ? 'text-[15px]' : 'text-[14.5px]'} />
        <span className="mt-auto flex items-center gap-3">
          <WriteButton story={story} onSelect={onSelect} bg={cat.btn} fg="#fff" />
          <span className="ml-auto">{written && <Written big />}</span>
        </span>
      </div>
    </li>
  )
}

function ListRow({ story, written, onSelect, i }) {
  const cat = catFor(story)
  return (
    <li className="feed-rise feed-row relative flex min-h-[66px] items-center gap-4 border-b border-[#E6DED0] pr-4 pl-0 last:border-b-0" style={{ '--i': i, '--cat': cat.c, '--cat-tint': cat.tint, '--cat-deep': cat.deep }}>
      <span aria-hidden="true" className="feed-rowbar w-1.5 self-stretch" style={{ background: cat.c }} />
      <span className="flex w-[120px] shrink-0"><TopicTag story={story} cat={cat} big className="max-w-full text-center" /></span>
      <span className="feed-hl min-w-0 flex-1 truncate py-2 font-serif text-[20px] font-bold">{story.headline}</span>
      <Speaker story={story} className="max-w-[180px] shrink-0 text-[14px] text-muted" />
      {written && <Written big />}
      <WriteButton story={story} onSelect={onSelect} bg={cat.btn} fg="#fff" />
    </li>
  )
}

/** Phone: the lead at full width with a larger headline, the rest compact with a round button; all in the same colours.
 * `dense` (the List view): the headline only, in a slimmer row. */
function PhoneCard({ story, lead, written, onSelect, i, dense = false }) {
  const { t } = useTranslation()
  const cat = catFor(story)
  if (lead) {
    return (
      <li
        className="feed-rise feed-card relative col-span-full flex flex-col gap-3 overflow-hidden rounded-[20px] border border-line bg-card p-4 pt-5"
        style={{ '--i': i, '--cat': cat.c, '--cat-deep': cat.deep }}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5" style={{ background: cat.c }} />
        <PartyMark story={story} color={cat.deep} />
        <span className="relative flex items-center gap-2">
          <TopicTag story={story} cat={cat} />
          <span className="rounded-full bg-[#F5A524] px-2.5 py-0.5 text-[12px] font-semibold text-ink">{t('app.feed.top')}</span>
        </span>
        <span className="feed-hl line-clamp-3 font-serif text-[20px] leading-[1.5] font-bold">{story.headline}</span>
        <Summary story={story} className="line-clamp-2 text-[17.5px]" />
        <Speaker story={story} className="text-[14px]" />
        <span className="flex items-center gap-3">
          <WriteButton story={story} onSelect={onSelect} bg={cat.btn} fg="#fff" />
          <span className="ml-auto">{written && <Written />}</span>
        </span>
      </li>
    )
  }
  return (
    <li className={cx('feed-rise feed-card relative flex items-center gap-3 overflow-hidden border border-line bg-card pr-3 pl-4', dense ? 'rounded-[14px] py-2' : 'rounded-[18px] py-3')} style={{ '--i': i, '--cat': cat.c, '--cat-deep': cat.deep }}>
      <span aria-hidden="true" className="feed-sidebar absolute inset-y-0 left-0 w-[5px]" style={{ background: cat.c }} />
      <PartyMark story={story} color={cat.deep} small />
      <span className="relative flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center gap-2">
          <TopicTag story={story} cat={cat} />
          {written && <Written />}
        </span>
        <span className={cx('feed-hl font-serif leading-[1.5] font-bold', dense ? 'line-clamp-2 text-[16px]' : 'line-clamp-2 text-[17px]')}>{story.headline}</span>
        {!dense && <Summary story={story} className="line-clamp-2 text-[16.5px]" />}
        {!dense && <Speaker story={story} className="text-[13px] text-muted" />}
      </span>
      <WriteButton story={story} onSelect={onSelect} bg={cat.btn} fg="#fff" round />
    </li>
  )
}

/** Phone filter sheet: a modal bottom sheet with a focus trap. */
function FilterSheet({ open, onClose, children }) {
  const ref = useRef(null)
  const startY = useRef(null)
  // The latest onClose without re-running the effect: it is a new function every render, and a re-run
  // moved focus to the first button, scrolling the sheet back to its top on every choice.
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    ref.current?.querySelector('button')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current()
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
  }, [open])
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
        'sb-press inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-semibold',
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
export default function StoryFeed({ stories, loading, error, tab, onTab, level = 'national', onLevel, region: regionParam, onRegion, userState = '', issue, onIssue, page, onPage, written, onSelect, recent = [] }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const tablet = useMediaQuery('(min-width: 768px)')
  const wide = useMediaQuery('(min-width: 1280px)')
  const wider = useMediaQuery('(min-width: 1680px)')
  const cols = wider ? 4 : wide ? 3 : 2
  const topRef = useRef(null)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [oppositionTenant, setOppositionTenant] = useState('')
  const [sort, setSort] = useState('latest')
  const [whenChoice, setWhenChoice] = useState(null)
  const [view, setView] = useState(readView)
  const [sheetOpen, setSheetOpen] = useState(false)
  // Phone and tablet only (desktop keeps the switch): the feed opens split, half national stories and half one state's (the
  // state picked from a dropdown), each with a "More" button that opens its full list. This
  // replaces hunting for the National / State switch inside the Customize sheet.
  const [split, setSplit] = useState(() => level === 'national')

  useEffect(() => {
    if (tab !== 'opposition') setOppositionTenant('')
  }, [tab])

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
  // On the opposition tab with one party chosen, only that party's stories count.
  const inParty = (s) => tab !== 'opposition' || !oppositionTenant || s.tenant === oppositionTenant
  const regionList = useMemo(() => {
    const by = {}
    for (const s of stateStories) if (s.category === tab && inParty(s)) by[s.region] = (by[s.region] || 0) + 1
    if (tab !== 'opposition') {
      // A state with stories only on the other tab still gets its chip (at 0).
      for (const s of stateStories) by[s.region] ??= 0
      // Keep the BJP's Madhya Pradesh feed selectable during quiet news cycles.
      if (tab === 'own') by['Madhya Pradesh'] ??= 0
    }
    // The opposition tab lists only the states where the party in view has stories
    // (no Madhya Pradesh chip for the Congress while it has none there).
    return Object.entries(by).map(([r, count]) => ({ region: r, count })).sort((a, b) => b.count - a.count || a.region.localeCompare(b.region))
  }, [stateStories, tab, oppositionTenant]) // eslint-disable-line react-hooks/exhaustive-deps
  const ownStateListed = regionList.some((r) => r.region === userState)
  const region = regionParam && (regionParam === 'all' || regionList.some((r) => r.region === regionParam))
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
    for (const s of stories) if (s.category === tab && inParty(s) && inWhen(s)) c[s.scope === 'state' ? 'state' : 'national'] += 1
    return c
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories, tab, oppositionTenant, when, todayKey, yesterdayKey])
  // How many stories each opposition party has, for the level, the state and the days in view.
  const partyCounts = useMemo(() => {
    const c = { '': 0, congress: 0, samajwadi: 0, jansuraaj: 0 }
    for (const s of levelStories) if (s.category === 'opposition' && inWhen(s)) { c[''] += 1; c[s.tenant] = (c[s.tenant] || 0) + 1 }
    return c
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelStories, when, todayKey, yesterdayKey])
  const partyOptions = ['', ...Object.keys(OPPOSITION_PARTY)].map((p) => ({ value: p, label: `${t(`app.feed.oppositionFilter.${p || 'all'}`)} (${partyCounts[p]})` }))
  const regionsShown = useMemo(() => regionList.map((r) => ({
    ...r,
    count: stateStories.filter((s) => s.region === r.region && s.category === tab && inParty(s) && inWhen(s)).length,
  })), // eslint-disable-next-line react-hooks/exhaustive-deps
  [regionList, stateStories, tab, oppositionTenant, when, todayKey, yesterdayKey])

  // Every filter but the level and the state, newest (or oldest) first.
  const matching = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const list = stories.filter(
      (s) =>
        s.category === tab &&
        (tab !== 'opposition' || !oppositionTenant || s.tenant === oppositionTenant) &&
        inWhen(s) &&
        (type === 'all' || s.contentType === type) &&
        (!issue || storyMatchesIssue(s, issue)) &&
        (!needle || `${s.headline} ${s.summary} ${(s.tags || []).join(' ')}`.toLowerCase().includes(needle)),
    )
    const time = (s) => s.date?.getTime() ?? 0
    return list.sort((a, b) => (sort === 'latest' ? time(b) - time(a) : time(a) - time(b)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories, tab, oppositionTenant, type, issue, query, sort, when, todayKey, yesterdayKey])
  // Newest first, but the day's hottest story leads (withTopFirst); oldest first is left as it is.
  const topFirst = (list) => (sort === 'latest' ? withTopFirst(list) : list)
  const filtered = useMemo(() => topFirst(matching.filter(inLevel)), // eslint-disable-line react-hooks/exhaustive-deps
    [matching, level, region])
  // The split view's two halves.
  const splitNational = useMemo(() => topFirst(matching.filter((s) => (s.scope || 'national') === 'national')), [matching]) // eslint-disable-line react-hooks/exhaustive-deps
  const splitState = useMemo(() => matching.filter((s) => s.scope === 'state' && (region === 'all' || s.region === region)), [matching, region])


  // Grid on a computer or tablet: whole rows on every page (page 1 also has the top story), so no card is left alone on the last row.
  const grid = tablet && view === 'grid'
  const gridCols = isDesktop ? cols : 2
  const per = grid ? gridCols * Math.max(2, Math.round(10 / gridCols)) : PAGE_SIZE
  const first = grid ? per + 1 : PAGE_SIZE
  const total = 1 + Math.ceil(Math.max(0, filtered.length - first) / per)
  const current = Math.min(Math.max(1, page), total)
  const start = current === 1 ? 0 : first + (current - 2) * per
  const shown = filtered.slice(start, current === 1 ? first : start + per)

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

  const anyFilter = Boolean(query || type !== 'all' || issue || whenChoice || oppositionTenant)
  const clear = () => {
    setQuery('')
    setType('all')
    setOppositionTenant('')
    setWhenChoice(null)
    onIssue(null)
    resetPage()
  }
  const pickWhen = (w) => {
    setWhenChoice(w)
    resetPage()
  }

  // On a phone the controls live in a sheet opened from the tab bar's "Customize" button. What is
  // changed from the defaults shows as small removable chips under the title, so nothing is hidden.
  const customized = anyFilter || level !== 'national' || region !== 'all' || sort !== 'latest'
  useEffect(() => {
    if (isDesktop) return undefined
    setCustomize({ open: () => setSheetOpen(true), active: customized })
    return () => setCustomize(null)
  }, [isDesktop, customized])
  // What the sheet's choices were when it opened: once one changes, an "Apply filters" button
  // rises from the bottom of the screen (the choices already apply; it closes the sheet on them).
  const filterKey = `${query}|${type}|${issue}|${whenChoice}|${oppositionTenant}|${level}|${region}|${sort}|${view}`
  const [openedKey, setOpenedKey] = useState('')
  useEffect(() => { setOpenedKey(sheetOpen ? filterKey : '') }, [sheetOpen]) // eslint-disable-line react-hooks/exhaustive-deps
  const sheetChanged = sheetOpen && openedKey !== '' && filterKey !== openedKey
  const activeChips = []
  if (level === 'state') {
    activeChips.push({ id: 'level', label: region !== 'all' ? regionName(region, lang) : t('app.feed.levels.state'), clear: () => { setWhenChoice(null); onLevel('national') } })
  }
  if (whenChoice && whenChoice !== 'week') activeChips.push({ id: 'when', label: t(`app.feed.${whenChoice}`), clear: () => setWhenChoice(null) })
  if (query.trim()) activeChips.push({ id: 'query', label: `\u201c${query.trim()}\u201d`, clear: () => setQuery('') })
  if (oppositionTenant) activeChips.push({ id: 'party', label: t(`app.feed.oppositionFilter.${oppositionTenant}`), clear: () => setOppositionTenant('') })
  if (issue) activeChips.push({ id: 'issue', label: t(`issues.${issue}.title`), clear: () => onIssue(null) })
  if (type !== 'all') activeChips.push({ id: 'type', label: t(`app.feed.types.${type}`), clear: () => setType('all') })
  if (sort !== 'latest') activeChips.push({ id: 'sort', label: t('app.feed.oldest'), clear: () => setSort('latest') })

  const cat = CAT[tab] || CAT.own
  const dateline = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())
  const countText = t('app.feed.count', { count: filtered.length })
  const replay = `${tab}-${level}-${region}-${when}-${view}-${issue}-${type}-${current}-${sort}`

  const levelProps = {
    level,
    onLevel: (v) => {
      setWhenChoice(null)
      setSplit(false)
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
      <h2 id="feed-h" className={cx('hd feed-cat m-0 text-[24px] leading-none sm:text-[28px]', !isDesktop && 'basis-full')} style={{ color: cat.deep }}>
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
      {isDesktop && <span className="hidden text-[15px] text-muted min-[1440px]:inline">{t('app.feed.hint')}</span>}
      {/* On a desktop the National / State switch sits in the filter bar under this row. */}
      {!isDesktop && <span className="ml-auto font-mono text-[13px] text-muted">{dateline}</span>}
      <span className="sr-only-sb" aria-live="polite">{loading ? '' : countText}</span>
    </div>
  )

  // One compact dropdown rather than a row of chips that wraps over two lines on a phone.
  const oppositionFilter = tab === 'opposition' && (
    <Dropdown
      ariaLabel={t('app.feed.oppositionFilter.label')}
      value={oppositionTenant}
      onChange={(v) => { setOppositionTenant(v); resetPage() }}
      options={partyOptions}
      fit
      className="shrink-0"
      buttonClassName="h-11 border-[1.5px] border-line font-semibold"
    />
  )

  const pager = <Pager current={current} total={total} onGo={onPage} />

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
              <ul className="m-0 grid list-none auto-rows-[minmax(236px,auto)] grid-cols-12 gap-3.5 p-0">
                {(() => {
                  // The top story takes its own full row (TopStory); the rest share rows as before.
                  const top = g.items.find((s) => s.id === leadId)
                  const rest = g.items.filter((s) => s.id !== leadId)
                  const spans = rowSpans(rest.map(() => 1), cols)
                  return [
                    top && <TopStory key={top.id} story={top} written={Boolean(written[top.id])} onSelect={onSelect} />,
                    ...rest.map((s, k) => <GridCard key={s.id} story={s} written={Boolean(written[s.id])} onSelect={onSelect} i={n++} span={spans[k]} />),
                  ]
                })()}
              </ul>
            ) : (
              <ul className={cx('m-0 grid list-none gap-2.5 p-0', view === 'grid' && 'md:grid-cols-2')}>
                {g.items.map((s) => (s.id === leadId
                  ? <TopStory key={s.id} story={s} written={Boolean(written[s.id])} onSelect={onSelect} compact />
                  : <PhoneCard key={s.id} story={s} written={Boolean(written[s.id])} onSelect={onSelect} i={n++} dense={view === 'list'} />))}
              </ul>
            )}
          </div>
        ))}
        {pager}
      </div>
    )
  }

  const splitView = split && !isDesktop && !loading && !error && stories.length > 0
  const SPLIT_N = 6
  const regionOptions = [
    { value: 'all', label: t('app.feed.levels.allRegions') },
    ...regionsShown.map((r) => ({ value: r.region, label: `${regionName(r.region, lang)} (${r.count})${r.region === userState ? ` · ${t('app.feed.levels.yours')}` : ''}` })),
  ]
  const splitHalf = ({ id, title, picker, items, more, empty }) => {
  // Two across on a tablet: the national half's top story has its own row, so one more card keeps the rows even.
  const shownN = SPLIT_N + (id === 'split-national' && tablet && view === 'grid' ? 1 : 0)
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <div className="flex min-h-11 flex-wrap items-center gap-2">
        <h2 id={id} className="hd m-0 text-[22px] leading-none" style={{ color: cat.deep }}>{title}</h2>
        {picker}
        <span className="ml-auto rounded-full px-2.5 py-0.5 font-mono text-[13px] font-semibold" style={{ background: cat.tint, color: cat.deep }}>
          {t('app.feed.count', { count: items.length })}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="m-0 rounded-[18px] border-[1.5px] border-dashed border-line p-5 text-[16px] text-muted">{empty}</p>
      ) : (
        (() => {
          const isLead = (k) => id === 'split-national' && k === 0
          const top = items.slice(0, shownN)
          return (
            <ul className={cx('m-0 grid list-none gap-2.5 p-0', view === 'grid' && 'md:grid-cols-2')}>
              {top.map((s, k) => (isLead(k)
                ? <TopStory key={s.id} story={s} written={Boolean(written[s.id])} onSelect={onSelect} compact />
                : <PhoneCard key={s.id} story={s} written={Boolean(written[s.id])} onSelect={onSelect} i={k} dense={view === 'list'} />))}
            </ul>
          )
        })()
      )}
      {items.length > shownN && (
        <button
          type="button"
          onClick={more}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-ink bg-card text-[16px] font-semibold"
        >
          {t('app.feed.split.more', { count: items.length - shownN })} <Icons.ArrowRight size={16} />
        </button>
      )}
    </section>
  )
  }
  const splitBody = splitView && (
    <div key={`split-${tab}-${region}`} className="flex flex-col gap-6">
      {splitHalf({
        id: 'split-national',
        title: t('app.feed.levels.national'),
        items: splitNational,
        empty: t('app.feed.noMatch'),
        more: () => { setSplit(false); onLevel('national'); resetPage() },
      })}
      <span aria-hidden="true" className="h-px bg-line" />
      {splitHalf({
        id: 'split-state',
        title: t('app.feed.levels.state'),
        picker: (
          <Dropdown
            ariaLabel={t('app.feed.levels.regions')}
            value={region}
            onChange={(r) => { setWhenChoice(null); onRegion(r) }}
            options={regionOptions}
            fit
            className="shrink-0"
            buttonClassName="h-11 border-[1.5px] border-ink font-semibold"
          />
        ),
        items: splitState,
        empty: t('app.feed.split.noState'),
        more: () => { setSplit(false); onLevel('state'); onRegion(region); resetPage() },
      })}
    </div>
  )

  if (isDesktop) {
    return (
      <div className="relative grid grid-cols-[272px_minmax(0,1fr)] gap-6 px-8 pt-3 pb-4 min-[1280px]:grid-cols-[312px_minmax(0,1fr)]">
        <MapBackdrop />
        <WriteRail
          tab={tab}
          onTab={onTab}
          counts={counts}
          when={when}
          onWhen={pickWhen}
          recent={recent}
        />
        <section aria-labelledby="feed-h" className="flex min-w-0 flex-col gap-3.5">
          <SchedulerStrip />
          <div className="flex h-[54px] items-center gap-3">
            <div className="min-w-0 flex-1">{h1}</div>
            {search}
            <label className="sr-only-sb" htmlFor="feed-sort">{t('app.feed.sort')}</label>
            <Dropdown
              id="feed-sort"
              fit
              value={sort}
              onChange={(v) => {
                setSort(v)
                resetPage()
              }}
              options={[{ value: 'latest', label: t('app.feed.latest') }, { value: 'oldest', label: t('app.feed.oldest') }]}
              className="shrink-0"
              buttonClassName="h-[46px] border-line text-[15px] font-medium"
            />
            <div role="group" aria-label={t('app.feed.view')} className="inline-flex h-[46px] shrink-0 items-center gap-0.5 rounded-full border-[1.5px] border-line bg-card p-1">
              {[['list', <Icons.List key="l" size={18} />], ['grid', <GridIcon key="g" />]].map(([v, icon]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  aria-label={t(`app.feed.${v}`)}
                  onClick={() => changeView(v)}
                  className={cx('sb-press grid size-9 place-items-center rounded-full', view === v ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2')}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>
          {/* The heading, then one filter bar close under it, left to right: the level, the party (opposition), the state. */}
          <div className="relative flex flex-col gap-2">
            {headlines}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
              <LevelBar {...levelProps} small part="switch" />
              {(oppositionFilter || level === 'state') && <span aria-hidden="true" className="h-7 w-px bg-line" />}
              {oppositionFilter}
              <LevelBar {...levelProps} part="regions" asDropdown />
              {/* Topic and kind sit here, in sight, rather than down the dark rail. */}
              <div className="ml-auto flex flex-wrap items-center gap-2.5">
                <label className="sr-only-sb" htmlFor="feed-topic">{t('app.feed.topic')}</label>
                <Dropdown
                  id="feed-topic"
                  fit
                  value={issue || ''}
                  onChange={(v) => { onIssue(v || null); resetPage() }}
                  options={[{ value: '', label: t('app.write.allTopics') }, ...TOPIC_FILTERS.map((i) => ({ value: i.slug, label: t(`issues.${i.slug}.title`) }))]}
                  className="shrink-0"
                  buttonClassName={cx('h-11 border-[1.5px] font-semibold', issue ? 'border-ink' : 'border-line')}
                />
                <label className="sr-only-sb" htmlFor="feed-type">{t('app.feed.type')}</label>
                <Dropdown
                  id="feed-type"
                  fit
                  value={type}
                  onChange={(v) => { setType(v); resetPage() }}
                  options={['all', 'news', 'press_conference'].map((k) => ({ value: k, label: k === 'all' ? t('app.feed.allKinds') : t(`app.feed.types.${k}`) }))}
                  className="shrink-0"
                  buttonClassName={cx('h-11 border-[1.5px] font-semibold', type !== 'all' ? 'border-ink' : 'border-line')}
                />
              </div>
            </div>
            <LevelBar {...levelProps} part="note" />
          </div>
          {body}
        </section>
      </div>
    )
  }

  // Phone and tablet.
  return (
    <section aria-labelledby="feed-h" className="relative flex flex-col gap-3.5 px-4 pt-3 pb-28">
      <MapBackdrop />
      {h1}
      <SchedulerStrip />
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
                className="rail-focus sb-press inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl px-1 text-[14px] font-semibold text-white"
                style={{ background: on ? c.btn : c.soft }}
              >
                <span className="truncate">{t(`app.feed.tabs.${id}`).split(' ')[0]}</span>
                <span className="rounded-full px-1.5 font-mono text-[12px]" style={on ? { background: '#15120E' } : { background: 'rgba(243,238,228,.12)' }}>{counts[id] || 0}</span>
              </button>
            )
          })}
        </div>
      </div>

      {splitView ? (
        <h2 id="feed-h" className="hd feed-cat m-0 text-[24px] leading-none" style={{ color: cat.deep }}>{t(`app.feed.head.${tab}`)}</h2>
      ) : (
        <>
          {headlines}
          {split || (
            <button
              type="button"
              onClick={() => { setSplit(true); onLevel('national'); resetPage() }}
              className="inline-flex min-h-10 items-center gap-1.5 self-start text-[15px] font-semibold text-saffron-deep"
            >
              <Icons.ArrowLeft size={16} /> {t('app.feed.split.back')}
            </button>
          )}
        </>
      )}
      {activeChips.length > 0 && (
        <div className="-mt-1 flex flex-wrap items-center gap-2">
          {activeChips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { c.clear(); resetPage() }}
              aria-label={t('app.feed.removeFilter', { name: c.label })}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-3 text-[14px] font-semibold"
            >
              {c.label}
              <Icons.Close size={14} />
            </button>
          ))}
          <button type="button" onClick={() => { clear(); setSort('latest'); onLevel('national'); resetPage() }} className="min-h-9 px-1 text-[14px] font-semibold text-saffron-deep underline underline-offset-4">
            {t('app.feed.clearShort')}
          </button>
        </div>
      )}
      {splitView ? splitBody : body}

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
          <div className="flex">{search}</div>
          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.feed.where')}</legend>
            <LevelBar {...levelProps} small />
          </fieldset>
          {tab === 'opposition' && (
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.feed.oppositionFilter.label')}</legend>
              <div role="radiogroup" aria-label={t('app.feed.oppositionFilter.label')} className="flex flex-wrap gap-2">
                {partyOptions.map(({ value, label }) => (
                  <Chip key={value} on={oppositionTenant === value} onClick={() => { setOppositionTenant(value); resetPage() }}>
                    {label}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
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
              {TOPIC_FILTERS.map((i) => (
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
          {!sheetChanged && (
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="min-h-14 w-full rounded-full bg-[#C2501A] text-[17px] font-semibold text-white"
            >
              {t('app.feed.showN', { count: filtered.length })}
            </button>
          )}
        </div>
        {sheetChanged && (
          <div className="feed-apply sticky bottom-0 -mx-5 mt-4 bg-[linear-gradient(180deg,transparent,var(--color-card)_28%)] px-5 pt-5 pb-1">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[#C2501A] text-[17px] font-semibold text-white shadow-[0_8px_24px_rgba(21,18,14,.25)]"
            >
              <Icons.Check size={18} />
              {t('app.feed.apply', { count: filtered.length })}
            </button>
          </div>
        )}
      </FilterSheet>
    </section>
  )
}
