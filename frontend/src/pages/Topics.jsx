import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { regionName } from '../data/regions'
import { savedCardWho, savedPhoto } from '../utils/photoStore'
import { cx, Icons, LineReveal } from '../components/sb'
import Pager from '../components/app/Pager.jsx'
import { MiniCard } from '../components/scheduler/Preview.jsx'
import { CAT, CAT_ICONS, radioKeys } from '../components/app/feedShared.jsx'
import './app.css'

const SIDES = ['bjp', 'opposition']
const CAT_OF = { bjp: 'own', opposition: 'opposition' }
const TOPICS_PER_PAGE = 13 // the hero and six rows of two
const STORIES_PER_PAGE = 10
const NATIONAL = '_national'
// The split bar: the two states with the most stories, then everything else.
const SPLIT = ['#E2611C', '#15120E', '#CFC4B4']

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

/** Where a topic's stories come from, as one bar and its legend. */
function Split({ stories, lang, dark = false }) {
  const { t } = useTranslation()
  const parts = useMemo(() => {
    const all = placeCounts(stories)
    const top = all.slice(0, 2).map(([r, n]) => ({ label: placeName(r, lang, t), n }))
    const rest = all.slice(2).reduce((a, [, n]) => a + n, 0)
    if (rest) top.push({ label: t('app.topics.others'), n: rest })
    return top
  }, [stories, lang, t])
  const total = stories.length || 1
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span aria-hidden="true" className={cx('flex h-2 w-full overflow-hidden rounded-full', dark ? 'bg-[#3B352D]' : 'bg-paper-2')}>
        {parts.map((p, i) => <span key={p.label} className="h-full" style={{ width: `${(p.n / total) * 100}%`, background: i === 1 && dark ? '#F3EEE4' : SPLIT[i] }} />)}
      </span>
      <span className={cx('flex flex-wrap gap-x-3 gap-y-0.5 text-[14px] font-medium', dark ? 'text-dark-muted' : 'text-muted')}>
        {parts.map((p, i) => (
          <span key={p.label} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: i === 1 && dark ? '#F3EEE4' : SPLIT[i] }} />
            {p.label} <b className={dark ? 'text-dark-text' : 'text-ink'}>{p.n}</b>
          </span>
        ))}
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

/** Page 1's first topic: the day's hottest issue, dark and big, with the post it would make. */
function HeroTopic({ topic, rank, lang, onOpen }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const c = CAT[CAT_OF[topic.side]]
  const lead = topic.stories[0]
  const ink = topic.side === 'bjp' ? '#15120E' : '#FFFFFF'
  return (
    <article className="feed-rise top-story relative grid overflow-hidden rounded-[28px] bg-ink p-5 text-dark-text sm:p-7 md:grid-cols-[minmax(0,1fr)_220px] md:items-center md:gap-8" style={{ '--i': 0 }}>
      <span aria-hidden="true" className="top-story-glow pointer-events-none absolute -top-28 right-10 size-[440px] rounded-full" style={{ '--glow': c.c }} />
      <div className="relative flex min-w-0 flex-col gap-4">
        <span className="inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-[15px] font-bold" style={{ background: c.c, color: ink }}>
          {t(rank === 1 ? 'app.topics.heroChip' : 'app.topics.rankHot', { rank })}
          <HeatBars value={topic.heat} on={ink} off={topic.side === 'bjp' ? 'rgba(21,18,14,.3)' : 'rgba(255,255,255,.35)'} />
        </span>
        <h2 className="m-0 font-serif text-[clamp(30px,3.4vw,44px)] leading-[1.25] font-extrabold">{topic.name}</h2>
        {lead && <p className="m-0 line-clamp-3 text-[18px] leading-[1.6] font-medium text-[#E9E1D3]">{lead.headline}</p>}
        <span className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <span className="flex flex-col leading-none">
            <span className="hd text-[34px] font-bold text-dark-text">{topic.stories.length}</span>
            <span className="text-[14px] text-dark-muted">{t('app.topics.newsWord', { count: topic.stories.length })}</span>
          </span>
          <Split stories={topic.stories} lang={lang} dark />
        </span>
        <span className="flex flex-wrap gap-3 pt-1">
          <button type="button" onClick={onOpen} className="feed-cta inline-flex h-[52px] items-center gap-2 rounded-full px-5 font-display text-[19px] font-bold" style={{ background: c.c, color: ink }}>
            {t('app.topics.allNews')} <Icons.ArrowRight size={18} className="feed-arrow" />
          </button>
          {lead && (
            <button type="button" onClick={() => navigate(writeUrl(lead), FROM_TOPICS)} className="sb-press inline-flex h-[52px] items-center rounded-full border-[1.5px] border-[#5A5148] px-5 text-[17px] font-semibold text-dark-text hover:border-dark-text">
              {t('app.topics.writeHottest')}
            </button>
          )}
        </span>
      </div>
      {lead && (
        <figure className="relative m-0 hidden flex-col items-center gap-2 md:flex">
          <Preview story={lead} />
          <figcaption className="text-[13px] font-semibold text-[#F4A574]">{t('app.topics.previewCap')}</figcaption>
        </figure>
      )}
    </article>
  )
}

/** Every other topic: a big outline rank, its name, the lead line, how many and from where, how hot. */
function TopicCard({ topic, rank, i, lang, thumb, onOpen }) {
  const { t } = useTranslation()
  const c = CAT[CAT_OF[topic.side]]
  const lead = topic.stories[0]
  return (
    <li className="feed-rise feed-card relative flex overflow-hidden rounded-[24px] border-[1.5px] border-line bg-card" style={{ '--i': i + 1, '--cat': c.c, '--cat-deep': c.deep }}>
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 gap-4 p-5 text-left after:absolute after:inset-0 after:content-[''] sm:p-6">
        <span className="flex min-w-0 flex-1 flex-col gap-2.5">
          <span className="flex items-start gap-3">
            <span aria-hidden="true" className="hd text-[46px] leading-[.85] font-bold text-transparent sm:text-[54px]" style={{ WebkitTextStroke: `1.5px ${c.c}` }}>#{rank}</span>
            <span className="sr-only-sb">#{rank}</span>
            <span className="feed-hl font-serif text-[21px] leading-[1.35] font-bold text-ink">{topic.name}</span>
          </span>
          {lead && <span className="line-clamp-2 text-[18px] leading-[1.55] font-medium text-ink-2">{lead.headline}</span>}
          <span className="mt-auto flex items-center gap-4 pt-1">
            <span className="shrink-0 text-[15px] font-semibold text-ink">{t('app.topics.count', { count: topic.stories.length })}</span>
            <Split stories={topic.stories} lang={lang} />
            <HeatBars value={topic.heat} on={c.c} />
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
        <span className="feed-hl font-serif text-[21px] leading-[1.4] font-bold text-ink sm:text-[22px]">{story.headline}</span>
        {story.summary && story.summary !== story.headline && <p className="m-0 line-clamp-2 text-[18px] leading-[1.6] font-medium text-ink-2">{story.summary}</p>}
        <span className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
          <button
            type="button"
            onClick={() => navigate(writeUrl(story), FROM_TOPICS)}
            className="feed-cta inline-flex h-12 w-fit items-center gap-2 rounded-full px-5 text-[16px] font-semibold text-white"
            style={{ background: c.btn }}
          >
            {t('app.feed.cta')} <Icons.ArrowRight size={17} className="feed-arrow" />
          </button>
          {story.sourceUrl && (
            <a href={story.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[16px] font-semibold underline decoration-line underline-offset-4 hover:decoration-ink" style={{ color: c.deep }}>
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
function Rail({ side, counts, onSide, places, region, onRegion, lang }) {
  const { t } = useTranslation()
  return (
    <aside className="flex flex-col gap-4 rounded-[28px] bg-ink p-5 text-paper sm:p-6 lg:gap-6 lg:sticky lg:top-24 lg:w-[320px] lg:shrink-0 lg:self-start">
      <div className="flex flex-col gap-3">
        <LineReveal lines={t('app.topics.titleLines', { returnObjects: true })} className="m-0 text-[clamp(40px,5vw,60px)] leading-[.9]" />
        <p className="sb-fade-in m-0 hidden text-[17px] leading-[1.55] text-[#E9E1D3] sm:block">{t('app.topics.introLong')}</p>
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
              className="rail-focus rail-cat flex min-h-16 items-center gap-3 rounded-2xl border px-4 text-left lg:min-h-[72px] lg:px-3.5"
              style={on ? { background: c.c, borderColor: c.c, color: ink } : { background: 'rgba(243,238,228,.05)', borderColor: 'rgba(243,238,228,.10)' }}
            >
              <span className="hidden size-11 shrink-0 place-items-center rounded-xl sm:grid" style={{ background: on ? 'rgba(21,18,14,.9)' : 'rgba(243,238,228,.08)', color: on ? c.lead : '#F3EEE4' }}>
                {CAT_ICONS[CAT_OF[id]]}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[18px] leading-tight font-semibold">{t(`app.topics.sides.${id}`)}</span>
                <span className={cx('hidden text-[14px] lg:block', on ? 'opacity-85' : 'text-[#CFC4B4]')}>{t(`app.topics.sideBody.${id}`)}</span>
              </span>
              <span className="hd shrink-0 text-[26px] leading-none font-bold">{counts[id] || 0}</span>
            </button>
          )
        })}
      </div>
      {places.length > 1 && (
        <div className="flex flex-col gap-2.5 border-t border-dark-line pt-4 lg:pt-5">
          <span className="text-[15px] font-semibold text-dark-muted">{t('app.topics.where')}</span>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible">
            {['', ...places].map((r) => {
              const on = region === r
              return (
                <button
                  key={r || 'all'}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onRegion(r)}
                  className={cx('sb-press min-h-11 shrink-0 rounded-full border px-4 text-[16px] font-semibold', on ? 'border-paper bg-paper text-ink' : 'border-dark-line text-dark-text hover:border-dark-muted')}
                >
                  {r ? placeName(r, lang, t) : t('app.topics.all')}
                </button>
              )
            })}
          </div>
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
        // A story that left the feed (older than three days) leaves its topic too.
        const list = topics.map((tp) => ({ ...tp, stories: tp.ids.map((id) => byId.get(id)).filter(Boolean) })).filter((tp) => tp.stories.length)
        if (live) setData(list)
      })
      .catch(() => live && setError(t('app.topics.error')))
    return () => { live = false }
  }, [lang, t])

  const counts = useMemo(() => Object.fromEntries(SIDES.map((s) => [s, (data || []).filter((tp) => tp.side === s).length])), [data])
  const mine = useMemo(() => (data || []).filter((tp) => tp.side === side), [data, side])
  const rankOf = (tp) => mine.indexOf(tp) + 1
  // "Where from": the states with the most of this side's stories, national last.
  const places = useMemo(() => placeCounts(mine.flatMap((tp) => tp.stories)).map(([r]) => r).filter((r) => r !== NATIONAL).slice(0, 6), [mine])
  const opened = open && mine.find((tp) => tp.name === open)
  const topicsHere = region ? mine.filter((tp) => tp.stories.some((s) => regionOf(s) === region)) : mine
  const storiesHere = opened ? (region ? opened.stories.filter((s) => regionOf(s) === region) : opened.stories) : []
  const list = opened ? storiesHere : topicsHere
  const per = opened ? STORIES_PER_PAGE : TOPICS_PER_PAGE
  const total = Math.max(1, Math.ceil(list.length / per))
  const current = Math.min(page, total)
  const shown = list.slice((current - 1) * per, current * per)
  const hero = !opened && current === 1 ? shown[0] : null
  const rest = hero ? shown.slice(1) : shown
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
        <Rail
          side={side}
          counts={counts}
          onSide={(v) => go({ side: v, topic: '', region: '', page: '' })}
          places={opened ? [] : places}
          region={region}
          onRegion={(r) => go({ region: r, page: '' })}
          lang={lang}
        />
        <section className="flex min-w-0 flex-1 flex-col gap-5">
          {error ? (
            <p role="alert" className="m-0 rounded-[20px] border-[1.5px] border-critical bg-card p-5 text-[17px] text-critical">{error}</p>
          ) : !data ? (
            <p className="m-0 text-[17px] text-muted" role="status">{t('app.topics.loading')}</p>
          ) : opened ? (
            <div className="flex flex-col gap-6 xl:flex-row xl:gap-7">
              <div className="flex min-w-0 flex-1 flex-col gap-5">
                <button type="button" onClick={() => go({ topic: '', page: '' })} className="sb-press inline-flex min-h-12 w-fit items-center gap-2 rounded-full border-[1.5px] border-line bg-card px-5 text-[16px] font-semibold text-ink hover:border-ink">
                  <Icons.ArrowLeft size={18} /> {t('app.topics.back')}
                </button>
                <header key={opened.name} className="flex flex-col gap-3">
                  <span className="sb-fade-in flex flex-wrap items-center gap-3 text-[16px] text-muted">
                    <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-[15px] font-bold text-dark-text">
                      {t('app.topics.rankHot', { rank: rankOf(opened) })} <HeatBars value={opened.heat} on="#E2611C" off="rgba(243,238,228,.25)" />
                    </span>
                    {t('app.topics.count', { count: opened.stories.length })} · {t('app.topics.window')}
                  </span>
                  <LineReveal as="h2" lang="hi" lines={[opened.name]} accent={null} className="m-0 font-serif text-[clamp(32px,4vw,46px)] leading-[1.25]" />
                </header>
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('app.topics.where')}>
                  {[['', opened.stories.length], ...placeCounts(opened.stories)].map(([r, n]) => {
                    const on = region === r
                    return (
                      <button
                        key={r || 'all'}
                        type="button"
                        aria-pressed={on}
                        onClick={() => go({ region: r, page: '' })}
                        className={cx('sb-press inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] px-4 text-[16px] font-semibold', on ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-ink')}
                      >
                        {r ? placeName(r, lang, t) : t('app.topics.all')}
                        <span className={cx('font-mono text-[14px]', on ? 'text-dark-muted' : 'text-muted')}>{n}</span>
                      </button>
                    )
                  })}
                  <span className="ml-auto text-[15px] font-semibold text-muted">{t('app.topics.hotFirst')}</span>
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
            <>
              {hero && <HeroTopic key={`${side}-${region}`} topic={hero} rank={rankOf(hero)} lang={lang} onOpen={() => openTopic(hero)} />}
              {rest.length > 0 && (
                <>
                  {hero && (
                    <header className="flex items-baseline gap-3 pt-2">
                      <h3 className="hd m-0 text-[30px] leading-none font-bold text-ink">{t('app.topics.restTitle')}</h3>
                      <span className="text-[16px] text-muted">{t('app.topics.restSub')}</span>
                    </header>
                  )}
                  <ul key={`${side}-${region}-${current}`} className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2">
                    {rest.map((tp, i) => (
                      <TopicCard key={tp.name} topic={tp} rank={rankOf(tp)} i={i} lang={lang} thumb={wide} onOpen={() => openTopic(tp)} />
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          {data && !error && <Pager current={current} total={total} onGo={(n) => go({ page: n > 1 ? n : '' })} />}
        </section>
      </div>
    </main>
  )
}
