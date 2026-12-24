import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, Dropdown, Icons } from '../sb'
import Pager from './Pager.jsx'
import { shuffled } from '../../utils/feedSeed'
import { sanghMatches, sanghQuery } from '../../utils/sanghSearch'

// Stories newer than this are shuffled; older ones follow, newest first.
const RECENT_DAYS = 90
const SANGH_PAGE_SIZE = 13

// The topics a swayamsevak looks for, each matched on the story's tags and
// its headline and summary.
const TOPICS = [
  { id: 'hindutva', words: ['हिंदुत्व', 'हिंदू राष्ट्र', 'हिंदू समाज', 'हिन्दू', 'हिंदू'] },
  { id: 'azadi', words: ['स्वतंत्रता', 'आज़ादी', 'आजादी', 'स्वाधीनता', 'स्वराज', 'क्रांतिकारी', 'बलिदान', 'अंग्रेज', 'विदेशी आक्रांता', 'आक्रमण', 'गुलामी', 'दासता', 'सावरकर'] },
  { id: 'rashtrabhakti', words: ['राष्ट्रभक्ति', 'देशभक्ति', 'भारत माता', 'राष्ट्र निर्माण', 'राष्ट्रीय', 'मातृभूमि', 'राष्ट्र'] },
  { id: 'sanatan', words: ['सनातन', 'धर्म', 'गीता', 'संत', 'मंदिर', 'राम', 'अध्यात्म', 'ईश्वर', 'उपनिषद', 'वेद'] },
  { id: 'sanskriti', words: ['संस्कृति', 'परंपरा', 'संस्कार', 'इतिहास', 'भाषा', 'विरासत', 'गौरव', 'सभ्यता'] },
  { id: 'akhand', words: ['अखंड', 'एकता', 'एकात्म', 'विविधता', 'अखंडता', 'सीमा', 'सुरक्षा'] },
  { id: 'swadeshi', words: ['स्वदेशी', 'आत्मनिर्भर', 'स्वावलंबन', 'स्व का', 'स्वबोध', 'स्वत्व', 'विनिर्माण', 'उद्योग', 'निवेश', 'अर्थव्यवस्था', 'व्यापार', 'कृषि', 'किसान'] },
  { id: 'samrasta', words: ['समरसता', 'जाति', 'छुआछूत', 'भेदभाव', 'सामाजिक'] },
  { id: 'seva', words: ['सेवा', 'आपदा', 'सहायता'] },
  { id: 'sangh', words: ['संघ कार्य', 'संगठन', 'शाखा', 'स्वयंसेवक', 'शताब्दी', 'पंच परिवर्तन', 'हेडगेवार', 'गुरुजी', 'प्रचारक', 'कार्यकर्ता'] },
  { id: 'matrushakti', words: ['मातृशक्ति', 'महिला', 'परिवार', 'कुटुंब', 'नारी'] },
  { id: 'yuva', words: ['युवा', 'विद्यार्थी', 'शिक्षा', 'तरुण'] },
  { id: 'jeevan', words: ['जीवन', 'मूल्य', 'आचरण', 'आदर्श', 'चरित्र', 'त्याग', 'समर्पण', 'सुख', 'सत्य', 'प्रेरणा', 'संकल्प', 'आदत', 'कर्तव्य', 'नैतिक'] },
  { id: 'paryavaran', words: ['पर्यावरण', 'प्रकृति', 'जल संरक्षण', 'पानी', 'नदी', 'वृक्ष', 'पेड़', 'प्रदूषण', 'हरित', 'जलवायु', 'गौ माता', 'गोवंश', 'गौसेवा'] },
  { id: 'samvad', words: ['पत्रकार', 'मीडिया', 'संवाद', 'साहित्य', 'पुस्तक', 'लेखक', 'फेक न्यूज़', 'सोशल मीडिया', 'नारद', 'कृत्रिम बुद्धि', 'तकनीक'] },
]
// "Others": whatever no topic above catches, so no story is left out of the filters.
const OTHER = { id: 'other' }

function matchesTopic(s, topic) {
  const hay = `${(s.tags || []).join(' ')} ${s.headline} ${s.summary || ''}`
  if (topic.id === 'other') return !TOPICS.some((t) => matchesTopic(s, t))
  return topic.words.some((w) => hay.includes(w))
}

const Dhwaj = ({ size = 22 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
    <path d="M8 3v27" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M9 4c5 1 9 3.5 15 4.5L17 12l7 3.5C18 17 13 15 9 15.5z" fill="#F07A1A" />
  </svg>
)

/**
 * /write for a swayamsevak: stories made from Sangh speeches, all of them
 * (no day window). No dates: the order is shuffled at every log-in, so the
 * feed reads fresh each visit. Each opens the writer like a party story.
 */
export default function SanghFeed({ stories, totalCount, loading, error, onSelect, onSwitch }) {
  const { t } = useTranslation()

  // Filters: words and topic; then a page at a time.
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('')
  const [page, setPage] = useState(1)
  // The stories the team put on top (shuffled among themselves), then the last
  // three months' stories, all of them shuffled anew for every visit and every
  // log-in or guest start (utils/feedSeed.js), then everything older, newest
  // first and not shuffled: an old story (a lockdown-era one) never gets ahead.
  const ordered = useMemo(() => {
    const cutoff = Date.now() - RECENT_DAYS * 24 * 3600 * 1000
    const when = (s) => (s.date ? s.date.getTime() : 0)
    const rest = stories.filter((s) => !s.featured)
    const recent = rest.filter((s) => when(s) >= cutoff)
    const older = rest.filter((s) => when(s) < cutoff).sort((a, b) => when(b) - when(a))
    return [
      ...shuffled(stories.filter((s) => s.featured)),
      ...shuffled(recent),
      ...older,
    ]
  }, [stories])
  const filtered = useMemo(() => {
    // A word finds its other words too ("100" the centenary, "bhagwat" भागवत): utils/sanghSearch.js.
    const tests = sanghQuery(query)
    const tp = [...TOPICS, OTHER].find((x) => x.id === topic)
    return ordered.filter((s) => sanghMatches(s, tests) && (!tp || matchesTopic(s, tp)))
  }, [ordered, query, topic])
  const anyFilter = Boolean(query || topic)
  const clear = () => { setQuery(''); setTopic(''); setPage(1) }
  const pick = (setter) => (v) => { setter(v); setPage(1) }
  // Pages like the neta feed, numbered: thirteen at a time, so the wide first card
  // and the twelve after it fill every row of the two columns.
  const total = Math.max(1, Math.ceil(filtered.length / SANGH_PAGE_SIZE))
  const current = Math.min(page, total)
  const visible = filtered.slice((current - 1) * SANGH_PAGE_SIZE, current * SANGH_PAGE_SIZE)
  const goPage = (n) => {
    setPage(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const selectCls = 'h-11 min-w-0 rounded-full border-[1.5px] border-line bg-card px-4 text-[15px] text-ink outline-none focus:border-saffron'

  return (
    <section
      aria-labelledby="sangh-h"
      className="flex flex-col gap-6 px-4 pt-4 pb-28 sm:px-8 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:pt-3 lg:pb-12 min-[1280px]:grid-cols-[340px_minmax(0,1fr)]"
    >
      {/* The glowing banner: on top on a phone, the left panel on a desktop (like the neta rail). */}
      <aside className="sangh-banner relative overflow-hidden rounded-[24px] bg-ink p-5 text-paper sm:rounded-[28px] sm:p-9 lg:sticky lg:top-[84px] lg:flex lg:min-h-[calc(100dvh-100px)] lg:flex-col lg:rounded-[24px] lg:p-7">
        <div aria-hidden="true" className="absolute -top-32 -right-24 size-[420px] rounded-full bg-[#E2611C]/25 blur-[110px]" />
        <div aria-hidden="true" className="sangh-rays absolute -right-10 -bottom-24 size-[360px] opacity-[.14] lg:-right-32 lg:-bottom-20 lg:size-[440px] lg:opacity-[.2]" />
        <div className="relative flex flex-col gap-4 lg:gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E2611C]/50 bg-[#E2611C]/12 px-3 py-1 font-mono text-[12.5px] font-semibold tracking-[.08em] text-[#F5C49A] uppercase">
              <span className="text-paper"><Dhwaj size={16} /></span>
              {t('app.sangh.eyebrow')}
            </span>
          </div>
          <h1 id="sangh-h" className="hd m-0 text-[clamp(30px,5.4vw,64px)] leading-[1] lg:text-[44px] min-[1280px]:text-[50px]">
            {t('app.sangh.title1')} <span className="text-saffron">{t('app.sangh.title2')}</span>
          </h1>
          <p className="m-0 max-w-[680px] font-serif text-[16.5px] leading-[1.6] font-medium text-dark-text/90 sm:text-[21px] sm:leading-[1.85] lg:text-[19px]">{t('app.sangh.sub')}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
      {/* The title on its own line on a phone, then the count and the switch button together on one line; on a wider screen all three in one row. */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-3">
        <h2 className="hd m-0 basis-full text-[26px] leading-none text-saffron-deep sm:basis-auto sm:text-[30px]">{t('app.sangh.head')}</h2>
        {!error && totalCount != null && (
          <span className="rounded-full bg-saffron-tint px-2 py-0.5 font-mono text-[12px] font-semibold whitespace-nowrap text-saffron-deep max-[389px]:px-1.5 max-[389px]:text-[11px] sm:px-2.5 sm:text-[13px]">
            {t('app.feed.count', { count: totalCount })}
          </span>
        )}
        {onSwitch && <button
          type="button"
          onClick={onSwitch}
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-ink px-3 text-[13px] font-semibold whitespace-nowrap text-paper transition-colors duration-300 max-[389px]:gap-1 max-[389px]:px-2.5 max-[389px]:text-[12px] hover:border-saffron-deep hover:bg-saffron-deep sm:gap-2 sm:px-4 sm:text-[14px]"
        >
          <Icons.Refresh size={16} className="text-saffron" />
          {t('app.audience.switch')}
        </button>}
      </div>

      {!loading && !error && stories.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <label className="relative flex min-w-0 flex-[1_1_100%] items-center sm:flex-[2_1_260px]">
              <Icons.Search size={17} className="pointer-events-none absolute left-4 text-muted" />
              <span className="sr-only-sb">{t('app.sangh.f.search')}</span>
              <input
                type="search"
                value={query}
                onChange={(e) => pick(setQuery)(e.target.value)}
                placeholder={t('app.sangh.f.search')}
                className={cx(selectCls, 'w-full pl-11')}
              />
            </label>
            <Dropdown
              ariaLabel={t('app.sangh.f.topic')}
              value={topic}
              onChange={(v) => pick(setTopic)(v)}
              options={[{ id: '' }, ...TOPICS, OTHER].map((x) => ({ value: x.id, label: x.id ? t(`app.sangh.topics.${x.id}`) : t('app.sangh.f.allTopics') }))}
              className="flex-[1_1_180px]"
              buttonClassName="h-11 border-line font-medium"
            />
          </div>
          {anyFilter && (
            <button type="button" onClick={clear} className="self-end px-1 text-[14px] font-semibold text-saffron-deep underline underline-offset-4">
              {t('app.feed.clear')}
            </button>
          )}
        </div>
      )}

      {loading ? (
        <ul aria-busy="true" className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 md:grid-cols-2">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="app-shimmer flex h-[200px] flex-col gap-4 rounded-[22px] border border-line bg-card p-5">
              <span className="h-5 w-1/3 rounded-full bg-paper-2" />
              <span className="h-5 w-11/12 rounded-full bg-paper-2" />
              <span className="h-5 w-2/3 rounded-full bg-paper-2" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <p role="alert" className="m-0 rounded-[22px] border-[1.5px] border-critical bg-card p-5 text-[17px] text-critical">{error}</p>
      ) : stories.length === 0 ? (
        <div className="sangh-empty flex flex-col items-center gap-4 rounded-[28px] border-[1.5px] border-dashed border-saffron bg-card px-6 py-12 text-center">
          <span className="sangh-flag grid size-16 place-items-center rounded-2xl bg-saffron-tint text-ink"><Dhwaj size={34} /></span>
          <p className="hd m-0 text-[28px] leading-tight sm:text-[32px]">{t('app.sangh.emptyTitle')}</p>
          <p className="m-0 max-w-[520px] text-[16.5px] leading-relaxed text-ink-2">{t('app.sangh.emptyBody')}</p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="m-0 rounded-[22px] border border-dashed border-line bg-card p-6 text-center text-[16px] text-muted">{t('app.sangh.f.none')}</p>
      ) : (
        <>
        <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 md:grid-cols-2">
          {visible.map((s, i) => (
            <li
              key={s.id}
              className={cx('feed-rise feed-card relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-card', i === 0 && 'md:col-span-2')}
              style={{ '--i': i, '--cat': '#E2611C', '--cat-deep': '#A23D0A' }}
            >
              <span aria-hidden="true" className="feed-bar h-1.5 shrink-0 bg-[linear-gradient(90deg,#E2611C,#F5A524)]" />
              {/* Prabhu Shri Ram, faint in the corner (as the party mark is on AmbedkarGPT's cards). */}
              <span aria-hidden="true" className="sangh-mark pointer-events-none absolute right-3 bottom-0 h-[76%] max-h-[210px] w-auto" />
              <div className="relative flex min-h-0 flex-1 flex-col gap-3 p-5">
                <span className="flex items-center gap-2 text-[14px] text-muted">
                  <span className="rounded-full bg-saffron-tint px-2.5 py-0.5 text-[12.5px] font-semibold text-saffron-deep">{t('app.sangh.tag')}</span>
                </span>
                <span className={cx('feed-hl pb-1 font-serif font-bold leading-[1.5]', i === 0 ? 'line-clamp-3 text-[23px] sm:text-[31px]' : 'line-clamp-4 text-[20px] sm:text-[23px]')}>{s.headline}</span>
                <span className="mt-auto">
                  <button
                    type="button"
                    onClick={() => onSelect(s)}
                    aria-label={`${t('app.feed.cta')}: ${s.headline}`}
                    className="feed-cta inline-flex h-10 items-center gap-1.5 rounded-full bg-[#C2501A] px-4 text-[14.5px] font-semibold text-white after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
                  >
                    {t('app.feed.cta')} <Icons.ArrowRight size={16} className="feed-arrow" />
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
        <Pager current={current} total={total} onGo={goPage} />
        </>
      )}
      </div>
    </section>
  )
}
