import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import * as api from '../api'
import { regionName } from '../data/regions'
import { cx, Icons, PillGroup } from '../components/sb'
import './app.css'

const SIDES = ['bjp', 'opposition']

/** The two ways into the news, side by side: every story (national / state) or the hot issues. */
export function FeedSwitch({ value, className }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <PillGroup
      kind="tabs"
      className={className}
      label={t('app.topics.switchLabel')}
      value={value}
      onChange={(v) => navigate(v === 'topics' ? '/topics' : '/write')}
      options={[{ value: 'write', label: t('app.topics.allNews') }, { value: 'topics', label: t('app.topics.title') }]}
    />
  )
}

function Chips({ regions, lang }) {
  return regions.map((r) => (
    <span key={r} className="rounded-full bg-saffron-tint px-2 py-0.5 text-[12px] font-semibold text-saffron-deep">{regionName(r, lang)}</span>
  ))
}

function TopicTile({ topic, lang, onOpen }) {
  const { t } = useTranslation()
  const lead = topic.stories[0]
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cx('sb-press flex w-full flex-col gap-2 rounded-[20px] border-[1.5px] border-line bg-card p-4 text-left hover:border-ink sm:p-5',
        topic.side === 'bjp' ? 'border-l-[6px] border-l-saffron' : 'border-l-[6px] border-l-ink')}
    >
      <span className="text-[20px] leading-snug font-bold text-ink sm:text-[22px]">{topic.name}</span>
      {lead && <span className="line-clamp-2 text-[15px] leading-[1.6] text-ink-2">{lead.headline}</span>}
      <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        {topic.heat >= 3 && <span className="font-semibold text-critical">🔥 {t('app.topics.hot')}</span>}
        <span>{t('app.topics.count', { count: topic.stories.length })}</span>
        <Chips regions={topic.regions} lang={lang} />
      </span>
    </button>
  )
}

function TopicStories({ topic, lang, onBack }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <section className="flex flex-col gap-4">
      <button type="button" onClick={onBack} className="sb-press inline-flex w-fit items-center gap-1.5 rounded-full border-[1.5px] border-line bg-card px-4 py-2 text-[14px] font-semibold text-ink hover:border-ink">
        <Icons.ArrowLeft size={16} /> {t('app.topics.back')}
      </button>
      <header className="flex flex-col gap-1">
        <h2 className="m-0 text-[26px] leading-snug font-bold text-ink sm:text-[32px]">{topic.name}</h2>
        <span className="text-[14px] text-muted">{t('app.topics.count', { count: topic.stories.length })} · {t('app.topics.window')}</span>
      </header>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2">
        {topic.stories.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 rounded-[18px] border-[1.5px] border-line bg-card p-4">
            <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
              <span className="rounded-full bg-paper px-2 py-0.5 font-semibold text-ink-2">{s.scope === 'state' ? regionName(s.region, lang) : t('app.topics.national')}</span>
              <span>{s.source} · {s.time}</span>
            </span>
            <span className="text-[17px] leading-snug font-semibold text-ink">{s.headline}</span>
            {s.summary && s.summary !== s.headline && <p className="m-0 line-clamp-3 text-[15px] leading-[1.6] text-ink-2">{s.summary}</p>}
            <button
              type="button"
              onClick={() => navigate(`/write?story=${encodeURIComponent(s.id)}`)}
              className="feed-cta sb-press mt-1 inline-flex h-10 w-fit items-center gap-1.5 rounded-full bg-ink px-4 text-[14.5px] font-semibold text-paper"
            >
              {t('app.feed.cta')} <Icons.ArrowRight size={16} className="feed-arrow" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Local trial: the last three days' hot stories grouped by issue, BJP and opposition apart (scripts/build_topics.py). */
export default function Topics() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const [params, setParams] = useSearchParams()
  const side = SIDES.includes(params.get('side')) ? params.get('side') : 'bjp'
  const open = params.get('topic')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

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

  const mine = useMemo(() => (data || []).filter((tp) => tp.side === side), [data, side])
  const opened = open && mine.find((tp) => tp.name === open)
  const go = (next) => setParams((p) => {
    const q = new URLSearchParams(p)
    for (const [k, v] of Object.entries(next)) {
      if (v) q.set(k, v)
      else q.delete(k)
    }
    return q
  })

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pt-6 pb-12 sm:px-10 sm:pt-8">
      <FeedSwitch value="topics" />
      <header className="flex flex-col gap-1">
        <h1 className="hd m-0 text-[clamp(48px,7vw,72px)]">{t('app.topics.title')}</h1>
        <span className="text-[15px] text-ink-2">{t('app.topics.intro')}</span>
      </header>
      {!opened && (
        <PillGroup
          label={t('app.topics.sideLabel')}
          value={side}
          onChange={(v) => go({ side: v, topic: '' })}
          options={SIDES.map((s) => ({ value: s, label: t(`app.topics.sides.${s}`) }))}
        />
      )}
      {error ? (
        <p role="alert" className="m-0 rounded-[18px] border-[1.5px] border-critical bg-card p-5 text-critical">{error}</p>
      ) : !data ? (
        <p className="m-0 text-muted" role="status">{t('app.topics.loading')}</p>
      ) : opened ? (
        <TopicStories topic={opened} lang={lang} onBack={() => go({ topic: '' })} />
      ) : mine.length === 0 ? (
        <p className="m-0 text-muted">{t('app.topics.empty')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((tp) => <TopicTile key={tp.name} topic={tp} lang={lang} onOpen={() => go({ topic: tp.name })} />)}
        </div>
      )}
    </main>
  )
}
