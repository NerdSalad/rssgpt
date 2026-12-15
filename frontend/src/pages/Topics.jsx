import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import * as api from '../api'
import { regionName } from '../data/regions'
import { cx, Icons, LineReveal } from '../components/sb'
import Pager from '../components/app/Pager.jsx'
import { CAT, CAT_ICONS, radioKeys } from '../components/app/feedShared.jsx'
import './app.css'

const SIDES = ['bjp', 'opposition']
const CAT_OF = { bjp: 'own', opposition: 'opposition' }
const TOPICS_PER_PAGE = 12
const STORIES_PER_PAGE = 10

function Heat({ heat }) {
  const { t } = useTranslation()
  if (heat < 2) return null
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[14px] font-bold', heat >= 3 ? 'bg-[#FDE2DF] text-critical' : 'bg-saffron-tint text-saffron-deep')}>
      🔥 {t(heat >= 3 ? 'app.topics.hottest' : 'app.topics.hot')}
    </span>
  )
}

function Chips({ regions, lang }) {
  return regions.map((r) => (
    <span key={r} className="rounded-full bg-paper-2 px-2.5 py-1 text-[14px] font-semibold text-ink-2">{regionName(r, lang)}</span>
  ))
}

function TopicTile({ topic, rank, i, lang, onOpen }) {
  const { t } = useTranslation()
  const c = CAT[CAT_OF[topic.side]]
  const lead = topic.stories[0]
  return (
    <li className="feed-rise feed-card relative flex overflow-hidden rounded-[24px] border-[1.5px] border-line bg-card" style={{ '--i': i, '--cat': c.c, '--cat-deep': c.deep }}>
      <span aria-hidden="true" className="feed-sidebar w-[6px] shrink-0" style={{ background: c.c }} />
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 flex-col gap-3 p-5 text-left after:absolute after:inset-0 after:content-[''] sm:p-6">
        <span className="flex items-center justify-between gap-3">
          <span className="font-mono text-[15px] font-semibold" style={{ color: c.deep }}>#{rank}</span>
          <Heat heat={topic.heat} />
        </span>
        <span className="feed-hl text-[24px] leading-[1.35] font-bold text-ink sm:text-[26px]">{topic.name}</span>
        {lead && <span className="line-clamp-3 text-[19px] leading-[1.6] font-medium text-ink sm:text-[20px]">{lead.headline}</span>}
        <span className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-[15px] text-muted">
          <span className="font-semibold text-ink">{t('app.topics.count', { count: topic.stories.length })}</span>
          <Chips regions={topic.regions} lang={lang} />
          <span className="ml-auto inline-flex items-center gap-1 font-semibold" style={{ color: c.deep }}>
            {t('app.topics.open')} <Icons.ArrowRight size={17} className="feed-arrow" />
          </span>
        </span>
      </button>
    </li>
  )
}

function StoryItem({ story, side, i, lang }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const c = CAT[CAT_OF[side]]
  return (
    <li className="feed-rise feed-card relative flex flex-col gap-3 overflow-hidden rounded-[22px] border-[1.5px] border-line bg-card p-5 sm:p-6" style={{ '--i': i, '--cat': c.c, '--cat-deep': c.deep }}>
      <span className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
        <span className="rounded-full px-2.5 py-1 font-semibold" style={{ background: c.tint, color: c.deep }}>
          {story.scope === 'state' ? regionName(story.region, lang) : t('app.topics.national')}
        </span>
        <span>{story.source} · {story.time}</span>
      </span>
      <span className="feed-hl text-[21px] leading-[1.4] font-bold text-ink">{story.headline}</span>
      {story.summary && story.summary !== story.headline && <p className="m-0 line-clamp-4 text-[19px] leading-[1.65] font-medium text-ink sm:text-[20px]">{story.summary}</p>}
      <button
        type="button"
        onClick={() => navigate(`/write?story=${encodeURIComponent(story.id)}`)}
        className="feed-cta mt-auto inline-flex h-12 w-fit items-center gap-2 rounded-full px-5 text-[16px] font-semibold text-white after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
        style={{ background: c.btn }}
      >
        {t('app.feed.cta')} <Icons.ArrowRight size={17} className="feed-arrow" />
      </button>
    </li>
  )
}

/** The dark rail on the left (as on Write): the heading and the BJP / opposition choice with counts. */
function Rail({ side, counts, onSide }) {
  const { t } = useTranslation()
  return (
    <aside className="flex flex-col gap-5 rounded-[28px] bg-ink p-5 text-paper sm:p-6 lg:gap-6 lg:sticky lg:top-24 lg:w-[340px] lg:shrink-0 lg:self-start">
      <div className="flex flex-col gap-3">
        <LineReveal lines={t('app.topics.titleLines', { returnObjects: true })} className="m-0 text-[clamp(44px,5vw,64px)] leading-[.9]" />
        <p className="sb-fade-in m-0 text-[17px] leading-[1.55] text-[#E9E1D3]">{t('app.topics.intro')}</p>
      </div>
      <div role="radiogroup" aria-label={t('app.topics.sideLabel')} className="grid grid-cols-2 gap-2.5 lg:flex lg:flex-col" onKeyDown={(e) => radioKeys(e, SIDES, side, onSide)}>
        {SIDES.map((id) => {
          const on = side === id
          const c = CAT[CAT_OF[id]]
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onSide(id)}
              className="rail-focus rail-cat flex min-h-16 items-center gap-3 rounded-2xl border px-4 text-left lg:min-h-[72px] lg:px-3.5"
              style={on ? { background: c.btn, borderColor: c.btn, color: '#fff' } : { background: 'rgba(243,238,228,.05)', borderColor: 'rgba(243,238,228,.10)' }}
            >
              <span className="hidden size-11 shrink-0 place-items-center rounded-xl sm:grid" style={{ background: on ? '#15120E' : 'rgba(243,238,228,.08)', color: on ? c.lead : '#F3EEE4' }}>
                {CAT_ICONS[CAT_OF[id]]}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[18px] leading-tight font-semibold">{t(`app.topics.sides.${id}`)}</span>
                <span className={cx('hidden text-[14px] lg:block', on ? 'text-white/85' : 'text-[#CFC4B4]')}>{t(`app.topics.sideBody.${id}`)}</span>
              </span>
              <span className="shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[14px] font-semibold" style={on ? { background: '#15120E', color: '#F3EEE4' } : { background: 'rgba(243,238,228,.10)' }}>
                {counts[id] || 0}
              </span>
            </button>
          )
        })}
      </div>
    </aside>
  )
}

/** Local trial: the last three days' hot stories grouped by issue, BJP and opposition apart (scripts/build_topics.py). */
export default function Topics() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const [params, setParams] = useSearchParams()
  const side = SIDES.includes(params.get('side')) ? params.get('side') : 'bjp'
  const open = params.get('topic')
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const topRef = useRef(null)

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
  const opened = open && mine.find((tp) => tp.name === open)
  const list = opened ? opened.stories : mine
  const per = opened ? STORIES_PER_PAGE : TOPICS_PER_PAGE
  const total = Math.max(1, Math.ceil(list.length / per))
  const current = Math.min(page, total)
  const shown = list.slice((current - 1) * per, current * per)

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

  return (
    <main className="relative flex flex-1 flex-col">
      <span aria-hidden="true" className="feed-map pointer-events-none fixed z-0 select-none" />
      <div ref={topRef} className="mx-auto flex w-full max-w-[1500px] scroll-mt-24 flex-col gap-6 px-4 pt-6 pb-14 sm:px-8 lg:flex-row lg:gap-8 lg:pt-8">
        <Rail side={side} counts={counts} onSide={(v) => go({ side: v, topic: '', page: '' })} />
        <section className="flex min-w-0 flex-1 flex-col gap-5">
          {error ? (
            <p role="alert" className="m-0 rounded-[20px] border-[1.5px] border-critical bg-card p-5 text-[17px] text-critical">{error}</p>
          ) : !data ? (
            <p className="m-0 text-[17px] text-muted" role="status">{t('app.topics.loading')}</p>
          ) : opened ? (
            <>
              <button type="button" onClick={() => go({ topic: '', page: '' })} className="sb-press inline-flex min-h-12 w-fit items-center gap-2 rounded-full border-[1.5px] border-line bg-card px-5 text-[16px] font-semibold text-ink hover:border-ink">
                <Icons.ArrowLeft size={18} /> {t('app.topics.back')}
              </button>
              <header key={opened.name} className="flex flex-col gap-2">
                <LineReveal as="h2" lines={[opened.name]} accent={null} className="m-0 text-[clamp(32px,4vw,48px)] leading-[1.2]" />
                <span className="sb-fade-in flex flex-wrap items-center gap-2 text-[16px] text-muted">
                  <Heat heat={opened.heat} />
                  {t('app.topics.count', { count: opened.stories.length })} · {t('app.topics.window')}
                </span>
              </header>
              <ul key={`${opened.name}-${current}`} className="m-0 grid list-none grid-cols-1 gap-4 p-0 xl:grid-cols-2">
                {shown.map((s, i) => <StoryItem key={s.id} story={s} side={side} i={i} lang={lang} />)}
              </ul>
            </>
          ) : mine.length === 0 ? (
            <p className="m-0 text-[17px] text-muted">{t('app.topics.empty')}</p>
          ) : (
            <ul key={`${side}-${current}`} className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2 2xl:grid-cols-3">
              {shown.map((tp, i) => (
                <TopicTile key={tp.name} topic={tp} rank={(current - 1) * per + i + 1} i={i} lang={lang} onOpen={() => go({ topic: tp.name, page: '' })} />
              ))}
            </ul>
          )}
          {data && !error && <Pager current={current} total={total} onGo={(n) => go({ page: n > 1 ? n : '' })} />}
        </section>
      </div>
    </main>
  )
}
