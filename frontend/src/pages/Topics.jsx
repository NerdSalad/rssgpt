import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { regionName, regionShort } from '../data/regions'
import { savedCardWho, savedPhoto } from '../utils/photoStore'
import { cx, Dropdown, Icons, LineReveal } from '../components/sb'
import Pager from '../components/app/Pager.jsx'
import { MiniCard } from '../components/scheduler/Preview.jsx'
import { CAT, CAT_ICONS, radioKeys } from '../components/app/feedShared.jsx'
import './app.css'

const SIDES = ['bjp', 'opposition']
const CAT_OF = { bjp: 'own', opposition: 'opposition' }
const TOP_N = 5 // only the hottest few, so the page reads as the day's hot issues, not all the news
const MIN_STORIES = 3 // fewer stories than this is one story, not an issue
const STORIES_PER_PAGE = 10
const NATIONAL = '_national'

/** Three small bars for how hot a topic or story is (0 to 3). */
function HeatBars({ value = 0, on = '#E2611C', off = '#D8CFBF', size = 'h-3 w-[5px]' }) {
  return (
    <span aria-hidden="true" className="inline-flex items-end gap-[3px]">
      {[1, 2, 3].map((i) => <span key={i} className={cx(size, 'rounded-[2px]')} style={{ background: i <= value ? on : off }} />)}
    </span>
  )
}

const regionOf = (s) => (s.scope === 'state' && s.region ? s.region : NATIONAL)
const placeName = (r, lang, t) => (r === NATIONAL ? t('app.topics.national') : regionName(r, lang))

/** Stories per place, most first: [[region, n], ...]. */
function placeCounts(stories) {
  const m = new Map()
  for (const s of stories) m.set(regionOf(s), (m.get(regionOf(s)) || 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] === NATIONAL) - (b[0] === NATIONAL))
}

/** Each place keeps its own colour on every card: national is always saffron, the big states always theirs. */
const PLACE_COLOR = { [NATIONAL]: '#E2611C', 'Uttar Pradesh': '#15120E', 'Madhya Pradesh': '#2F8F5B', Bihar: '#2F5D9E', Chhattisgarh: '#8E5BB5', Rajasthan: '#B8860B', Delhi: '#C2185B' }
const OTHER_STATES = ['#5C7C8A', '#8D6E63', '#6B8E23']
const OTHERS_COLOR = '#CFC4B4'
const placeColor = (r) => PLACE_COLOR[r] || OTHER_STATES[[...r].reduce((a, ch) => a + ch.charCodeAt(0), 0) % OTHER_STATES.length]

/** Where a topic's stories come from: one bar, and one short legend line (state codes, the full name on hover). */
function Split({ stories, lang, count, heat }) {
  const { t } = useTranslation()
  const parts = useMemo(() => {
    const all = placeCounts(stories)
    const top = all.slice(0, 2).map(([r, n]) => ({
      key: r,
      short: r === NATIONAL ? t('app.topics.nationalShort') : regionShort(r, lang),
      full: placeName(r, lang, t),
      color: placeColor(r),
      n,
    }))
    const rest = all.slice(2).reduce((a, [, n]) => a + n, 0)
    if (rest) top.push({ key: 'others', short: t('app.topics.others'), full: t('app.topics.others'), color: OTHERS_COLOR, n: rest })
    return top
  }, [stories, lang, t])
  const total = stories.length || 1
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-2">
      <span aria-hidden="true" className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-paper-2">
        {parts.map((p) => <span key={p.key} className="h-full" style={{ width: `${(p.n / total) * 100}%`, background: p.color }} />)}
      </span>
      {/* One line under the bar: how many, where from, how hot. */}
      <span className="flex min-w-0 items-center gap-x-3 overflow-hidden text-[14px] font-medium whitespace-nowrap text-muted">
        {count}
        {parts.map((p) => (
          <span key={p.key} title={`${p.full}: ${p.n}`} className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="sr-only-sb">{p.full}</span>
            <span aria-hidden="true">{p.short}</span> <b className="text-ink">{p.n}</b>
          </span>
        ))}
        {heat && <span className="ml-auto shrink-0 pl-2">{heat}</span>}
      </span>
    </span>
  )
}

/** The writer's name and photo for the live card previews. */
function useWho() {
  const { user } = useAuth()
  return useMemo(() => {
    const who = savedCardWho(user?.id)
    return { author: who.name ?? user?.name ?? '', role: who.role ?? user?.role ?? '', photo: savedPhoto(user?.id) }
  }, [user])
}

const tenantOf = (story) => (story?.category === 'opposition' && story.tenant ? story.tenant : 'bjp')
const writeUrl = (story) => `/write?story=${encodeURIComponent(story.id)}`
// Write's back button then returns here (to this issue, filter and page) instead of to its own feed.
const FROM_TOPICS = { state: { from: 'topics' } }

/** The hottest story's post, drawn live with the app's own card code. */
function Preview({ story, width = 'w-[190px]', rotate = 'rotate-2' }) {
  const who = useWho()
  return (
    <span className={cx('block overflow-hidden rounded-xl shadow-[0_26px_40px_-22px_rgba(0,0,0,.95)]', width, rotate)}>
      <MiniCard headline={story.headline} tenant={tenantOf(story)} look="dark" layout="classic" {...who} />
    </span>
  )
}

/** A topic: a big outline rank, its name, the lead line, how many and from where, how hot. #1 takes the full row. */
function TopicCard({ topic, rank, i, lang, thumb, onOpen, wide = false }) {
  const { t } = useTranslation()
  const c = CAT[CAT_OF[topic.side]]
  const lead = topic.stories[0]
  return (
    <li className={cx('feed-rise feed-card relative flex overflow-hidden rounded-[24px] border-[1.5px] border-line bg-card', wide && 'md:col-span-2')} style={{ '--i': i + 1, '--cat': c.c, '--cat-deep': c.deep }}>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 gap-4 p-5 text-left after:absolute after:inset-0 after:content-[''] sm:p-6">
        {/* The rank keeps its own column top to bottom, so every line of the card starts at the same edge. */}
        <span aria-hidden="true" className="topic-rank relative w-[64px] shrink-0 sm:w-[92px]" style={{ '--rank': c.c }}>
          {/* A blurred copy behind the numeral gives it a soft glow; the numeral itself fades from its colour to the card. */}
          <span className="topic-rank-glow hd absolute top-0 left-0">{rank}</span>
          <span className="topic-rank-num hd relative block"><span className="topic-rank-hash">#</span>{rank}</span>
        </span>
        <span className="sr-only-sb">#{rank}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-2.5">
          <span className="feed-hl font-serif text-[21px] leading-[1.35] font-bold text-ink">{topic.name}</span>
          {lead && <span className="line-clamp-2 text-[16.5px] leading-[1.5] font-medium text-ink-2 sm:text-[19px] sm:leading-[1.6]">{lead.headline}</span>}
          <span className="mt-auto flex pt-1">
            <Split
              stories={topic.stories}
              lang={lang}
              count={<span className="shrink-0 text-[15px] font-semibold text-ink">{t('app.topics.count', { count: topic.stories.length })} ·</span>}
              heat={<HeatBars value={topic.heat} on={c.c} />}
            />
          </span>
        </span>
        {thumb && lead && (
          <span className="hidden w-[84px] shrink-0 self-center sm:block">
            <Preview story={lead} width="w-[84px]" rotate="rotate-3" />
          </span>
        )}
      </button>
    </li>
  )
}

function StoryItem({ story, side, i, lang }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const c = CAT[CAT_OF[side]]
  return (
    <li className="feed-rise feed-card relative flex overflow-hidden rounded-[22px] border-[1.5px] border-line bg-card" style={{ '--i': i, '--cat': c.c, '--cat-deep': c.deep }}>
      <span aria-hidden="true" className="w-[5px] shrink-0" style={{ background: c.c }} />
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5 sm:p-6">
        <span className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
          <span className="rounded-full px-2.5 py-1 font-semibold" style={{ background: c.tint, color: c.deep }}>{placeName(regionOf(story), lang, t)}</span>
          <span className="min-w-0 flex-1 truncate">{story.source} · {story.time}</span>
          {story.heat != null && <HeatBars value={story.heat} on={c.c} />}
        </span>
        <span className="feed-hl font-serif text-[20px] leading-[1.4] font-bold text-ink sm:text-[22px]">{story.headline}</span>
        {story.summary && story.summary !== story.headline && <p className="m-0 line-clamp-2 text-[16.5px] leading-[1.5] font-medium text-ink-2 sm:text-[18px] sm:leading-[1.6]">{story.summary}</p>}
        <span className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          <button
            type="button"
            onClick={() => navigate(writeUrl(story), FROM_TOPICS)}
            className="feed-cta inline-flex h-12 w-fit items-center gap-2 rounded-full px-5 text-[16px] font-semibold text-white after:absolute after:inset-0 after:content-['']"
            style={{ background: c.btn }}
          >
            {t('app.feed.cta')} <Icons.ArrowRight size={17} className="feed-arrow" />
          </button>
          {/* Production has no source link: many are the party's YouTube videos. */}
          {import.meta.env.DEV && story.sourceUrl && (
            <a href={story.sourceUrl} target="_blank" rel="noopener noreferrer" className="relative z-[1] text-[16px] font-semibold underline decoration-line underline-offset-4 hover:decoration-ink" style={{ color: c.deep }}>
              {t('app.topics.read')}
            </a>
          )}
        </span>
      </div>
    </li>
  )
}

/** The opened topic's dark side panel: its hottest story's post, and the topics next to it. */
function TopicPanel({ topic, related, rankOf, onOpen }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const c = CAT[CAT_OF[topic.side]]
  const lead = topic.stories[0]
  const ink = topic.side === 'bjp' ? '#15120E' : '#FFFFFF'
  return (
    <aside className="relative hidden flex-col gap-4 overflow-hidden rounded-[26px] bg-ink p-6 text-dark-text xl:sticky xl:top-24 xl:flex xl:w-[300px] xl:shrink-0 xl:self-start">
      <span aria-hidden="true" className="top-story-glow pointer-events-none absolute -top-24 -right-16 size-[300px] rounded-full" style={{ '--glow': c.c }} />
      <span className="relative text-[15px] font-semibold text-dark-muted">{t('app.topics.panelTitle')}</span>
      {lead && (
        <>
          <span className="relative mx-auto"><Preview story={lead} width="w-[200px]" rotate="-rotate-1" /></span>
          <button type="button" onClick={() => navigate(writeUrl(lead), FROM_TOPICS)} className="feed-cta relative inline-flex h-[52px] items-center justify-center gap-2 rounded-full px-5 font-display text-[18px] font-bold" style={{ background: c.c, color: ink }}>
            {t('app.topics.writeHottest')} <Icons.ArrowRight size={18} className="feed-arrow" />
          </button>
        </>
      )}
      {related.length > 0 && (
        <div className="relative flex flex-col gap-1 border-t border-dark-line pt-4">
          <span className="pb-1 text-[15px] font-semibold text-dark-muted">{t('app.topics.related')}</span>
          {related.map((tp) => (
            <button key={tp.name} type="button" onClick={() => onOpen(tp)} className="sb-press flex items-start gap-3 rounded-xl p-2 text-left hover:bg-white/5">
              <span className="hd text-[22px] leading-none font-bold" style={{ color: c.c }}>#{rankOf(tp)}</span>
              <span className="text-[16px] leading-snug font-semibold">{tp.name}</span>
            </button>
          ))}
        </div>
      )}
    </aside>
  )
}

/** The dark rail on the left (as on Write): the heading, the BJP / opposition choice with counts, and where from. */
function Rail({ side, counts, onSide, top }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lead = top?.stories[0]
  const sc = CAT[CAT_OF[side]]
  // Devanagari reads small next to Latin at one size: on a desktop the Hindi text goes a step up (phones keep theirs).
  const hi = i18n.language !== 'en'
  return (
    <aside className="flex flex-col gap-3 rounded-[24px] bg-ink p-4 text-paper sm:gap-4 sm:rounded-[28px] sm:p-6 lg:gap-5 lg:sticky lg:top-24 lg:w-[360px] lg:shrink-0 lg:self-start">
      <div className="flex flex-col gap-3">
        {/* On a phone the heading is one short line, so the issues show sooner. */}
        <LineReveal lines={t('app.topics.titleLines', { returnObjects: true })} className="m-0 text-[44px] leading-[.9] max-sm:flex max-sm:justify-center max-sm:gap-3 sm:text-[clamp(40px,5vw,60px)]" />
        <p className={cx('sb-fade-in m-0 hidden text-[17px] leading-[1.55] text-[#E9E1D3] sm:block', hi ? 'lg:text-[21px]' : 'lg:text-[19px]')}>{t('app.topics.introLong')}</p>
      </div>
      <div role="radiogroup" aria-label={t('app.topics.sideLabel')} className="grid grid-cols-2 gap-2.5 lg:flex lg:flex-col" onKeyDown={(e) => radioKeys(e, SIDES, side, onSide)}>
        {SIDES.map((id) => {
          const on = side === id
          const c = CAT[CAT_OF[id]]
          const ink = id === 'bjp' ? '#15120E' : '#FFFFFF'
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onSide(id)}
              className="rail-focus rail-cat flex min-h-12 items-center gap-3 rounded-2xl border px-4 text-left sm:min-h-16 lg:min-h-[88px] lg:px-4"
              style={on ? { background: c.c, borderColor: c.c, color: ink } : { background: 'rgba(243,238,228,.05)', borderColor: 'rgba(243,238,228,.10)' }}
            >
              <span className="hidden size-11 shrink-0 place-items-center rounded-xl sm:grid lg:size-12" style={{ background: on ? 'rgba(21,18,14,.9)' : 'rgba(243,238,228,.08)', color: on ? c.lead : '#F3EEE4' }}>
                {CAT_ICONS[CAT_OF[id]]}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cx('text-[18px] leading-tight font-semibold', hi ? 'lg:text-[23px]' : 'lg:text-[21px]')}>{t(`app.topics.sides.${id}`)}</span>
                <span className={cx('hidden text-[14px] lg:block', hi ? 'lg:text-[17px]' : 'lg:text-[15.5px]', on ? 'opacity-85' : 'text-[#CFC4B4]')}>{t(`app.topics.sideBody.${id}`)}</span>
              </span>
              <span className="hd shrink-0 text-[22px] leading-none font-bold sm:text-[26px] lg:text-[32px]">{counts[id] || 0}</span>
            </button>
          )
        })}
      </div>
      {/* Desktop: the side's hottest issue and a way to write on it, so the panel is not empty under the choice. */}
      {lead && (
        <div className="hidden flex-col gap-3 border-t border-dark-line pt-4 lg:flex">
          <div className="flex items-center gap-4">
            <span className="shrink-0"><Preview story={lead} width="w-[80px]" rotate="-rotate-2" /></span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-[14px] font-semibold" style={{ color: sc.c }}>#1 · {t('app.topics.hottest')}</span>
              <span className={cx('line-clamp-3 leading-snug font-semibold', hi ? 'text-[19px]' : 'text-[17px]')}>{top.name}</span>
            </span>
          </div>
          <button type="button" onClick={() => navigate(writeUrl(lead), FROM_TOPICS)} className="feed-cta inline-flex h-[52px] items-center justify-center gap-2 rounded-full px-5 font-display text-[18px] font-bold" style={{ background: sc.c, color: side === 'bjp' ? '#15120E' : '#FFFFFF' }}>
            {t('app.topics.writeHottest')} <Icons.ArrowRight size={18} className="feed-arrow" />
          </button>
        </div>
      )}
    </aside>
  )
}

/** The small cards draw a real post each, so only where there is room for them. */
function useWide() {
  const [wide, setWide] = useState(() => typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia('(min-width: 1024px)')
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

/** Local trial: the last three days' hot stories grouped by issue, BJP and opposition apart (scripts/build_topics.py). */
export default function Topics() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const [params, setParams] = useSearchParams()
  const side = SIDES.includes(params.get('side')) ? params.get('side') : 'bjp'
  const open = params.get('topic')
  const region = params.get('region') || ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const topRef = useRef(null)
  const wide = useWide()

  useEffect(() => {
    let live = true
    Promise.all([api.getTopics(), api.getStories({ lang })])
      .then(([topics, stories]) => {
        const byId = new Map(stories.map((s) => [s.id, s]))
        // A story that left the feed (older than three days) leaves its topic too; an issue needs MIN_STORIES stories left.
        const list = topics.map((tp) => ({ ...tp, stories: tp.ids.map((id) => byId.get(id)).filter(Boolean) })).filter((tp) => tp.stories.length >= MIN_STORIES)
        if (live) setData(list)
      })
      .catch(() => live && setError(t('app.topics.error')))
    return () => { live = false }
  }, [lang, t])

  const counts = useMemo(() => Object.fromEntries(SIDES.map((s) => [s, Math.min(TOP_N, (data || []).filter((tp) => tp.side === s).length)])), [data])
  // The topics come hottest first (GET /news/topics); only the top few of a side are shown.
  const mine = useMemo(() => (data || []).filter((tp) => tp.side === side).slice(0, TOP_N), [data, side])
  const rankOf = (tp) => mine.indexOf(tp) + 1
  const opened = open && mine.find((tp) => tp.name === open)
  const topicsHere = mine
  const storiesHere = opened ? (region ? opened.stories.filter((s) => regionOf(s) === region) : opened.stories) : []
  const list = opened ? storiesHere : topicsHere
  const per = opened ? STORIES_PER_PAGE : TOP_N
  const total = Math.max(1, Math.ceil(list.length / per))
  const current = Math.min(page, total)
  const shown = list.slice((current - 1) * per, current * per)
  const near = opened ? mine.filter((tp) => tp !== opened && tp.regions.some((r) => opened.regions.includes(r))) : []
  const related = opened ? [...near, ...mine.filter((tp) => tp !== opened && !near.includes(tp))].slice(0, 3) : []

  const go = (next) => {
    setParams((p) => {
      const q = new URLSearchParams(p)
      for (const [k, v] of Object.entries(next)) {
        if (v) q.set(k, String(v))
        else q.delete(k)
      }
      return q
    })
    topRef.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const openTopic = (tp) => go({ topic: tp.name, page: '' })

  return (
    <main className="relative flex flex-1 flex-col">
      <span aria-hidden="true" className="feed-map pointer-events-none fixed z-0 select-none" />
      <div ref={topRef} className="mx-auto flex w-full max-w-[1500px] scroll-mt-24 flex-col gap-6 px-4 pt-6 pb-14 sm:px-8 lg:flex-row lg:gap-8 lg:pt-8">
        {!opened && <Rail
          side={side}
          counts={counts}
          onSide={(v) => go({ side: v, topic: '', region: '', page: '' })}
          top={mine[0]}
        />}
        <section className="flex min-w-0 flex-1 flex-col gap-5">
          {error ? (
            <p role="alert" className="m-0 rounded-[20px] border-[1.5px] border-critical bg-card p-5 text-[17px] text-critical">{error}</p>
          ) : !data ? (
            <p className="m-0 text-[17px] text-muted" role="status">{t('app.topics.loading')}</p>
          ) : opened ? (
            <div className="flex flex-col gap-6 xl:flex-row xl:gap-7">
              <div className="flex min-w-0 flex-1 flex-col gap-5">
                <button type="button" onClick={() => go({ topic: '', region: '', page: '' })} className="sb-press inline-flex min-h-12 w-fit items-center gap-2 rounded-full border-[1.5px] border-line bg-card px-5 text-[16px] font-semibold text-ink hover:border-ink">
                  <Icons.ArrowLeft size={18} /> {t('app.topics.back')}
                </button>
                {/* The opened issue's own dark header, as the hot issues box: its rank, side, how hot, name and how many stories. */}
                <header key={opened.name} className="feed-rise relative flex gap-4 overflow-hidden rounded-[24px] bg-ink p-5 text-dark-text sm:gap-5 sm:rounded-[28px] sm:p-7" style={{ '--i': 0 }}>
                  <span aria-hidden="true" className="top-story-glow pointer-events-none absolute -top-24 -right-16 size-[320px] rounded-full" style={{ '--glow': CAT[CAT_OF[side]].c }} />
                  <span aria-hidden="true" className="hd relative shrink-0 text-[52px] leading-[.85] font-bold text-transparent sm:text-[72px]" style={{ WebkitTextStroke: `1.5px ${CAT[CAT_OF[side]].c}` }}>#{rankOf(opened)}</span>
                  <span className="relative flex min-w-0 flex-1 flex-col gap-3">
                    <span className="flex flex-wrap items-center gap-2 text-[15px] text-dark-muted">
                      <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold" style={{ background: CAT[CAT_OF[side]].c, color: side === 'bjp' ? '#15120E' : '#FFFFFF' }}>
                        {t(`app.topics.sides.${side}`)} <HeatBars value={opened.heat} on={side === 'bjp' ? '#15120E' : '#FFFFFF'} off={side === 'bjp' ? 'rgba(21,18,14,.3)' : 'rgba(255,255,255,.35)'} />
                      </span>
                      {t('app.topics.window')}
                    </span>
                    <LineReveal as="h2" lines={[opened.name]} accent={null} className="m-0 font-serif text-[clamp(26px,4vw,44px)] leading-[1.25] text-dark-text" />
                    <span className="text-[16px] font-semibold text-dark-text">{t('app.topics.count', { count: opened.stories.length })}</span>
                  </span>
                </header>
                <div className="flex items-center gap-3">
                  <label className="sr-only-sb" htmlFor="topic-where">{t('app.topics.where')}</label>
                  <Dropdown
                    id="topic-where"
                    fit
                    value={region}
                    onChange={(r) => go({ region: r, page: '' })}
                    options={[['', opened.stories.length], ...placeCounts(opened.stories)].map(([r, n]) => ({ value: r, label: `${r ? placeName(r, lang, t) : t('app.topics.allPlaces')} (${n})` }))}
                    buttonClassName="h-12 border-line bg-card text-[17px] font-semibold"
                  />
                  <span className="ml-auto inline-flex items-center gap-1.5 text-[17px] font-semibold text-ink-2">
                    <HeatBars value={3} /> {t('app.topics.hotFirst')}
                  </span>
                </div>
                <ul key={`${opened.name}-${region}-${current}`} className="m-0 flex list-none flex-col gap-4 p-0">
                  {shown.map((s, i) => <StoryItem key={s.id} story={s} side={side} i={i} lang={lang} />)}
                </ul>
              </div>
              <TopicPanel topic={opened} related={related} rankOf={rankOf} onOpen={openTopic} />
            </div>
          ) : topicsHere.length === 0 ? (
            <p className="m-0 text-[17px] text-muted">{t('app.topics.empty')}</p>
          ) : (
              <ul key={`${side}-${region}`} className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2">
                {shown.map((tp, i) => (
                  <TopicCard key={tp.name} topic={tp} rank={rankOf(tp)} i={i} lang={lang} thumb={wide} wide={i === 0 && shown.length % 2 === 1} onOpen={() => openTopic(tp)} />
                ))}
              </ul>
            )}
          {data && !error && <Pager current={current} total={total} onGo={(n) => go({ page: n > 1 ? n : '' })} />}
        </section>
      </div>
    </main>
  )
}
