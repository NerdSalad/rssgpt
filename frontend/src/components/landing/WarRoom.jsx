import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PLATFORM_BRAND, PlatformLogo, RollButton, cx, prefersReducedMotion } from '../sb'
import WarRoomContact from './WarRoomContact.jsx'

// Party saffron and opposition blue, as on the /write feed (dark-card shades).
const SIDE = { party: '#F07A1A', opp: '#8FB2EA' }
// The order of the /write platform picker.
const PLATFORMS = ['whatsapp', 'facebook', 'reddit', 'x']

// The sample stories: which side, which level (and so which radar ring), where
// on the ring, and the platform its reply is written for. Text is in the locale.
const ROWS = [
  { side: 'opp', level: 'national', angle: -40, platform: 'whatsapp' },
  { side: 'party', level: 'state', angle: 200, platform: 'facebook' },
  { side: 'party', level: 'national', angle: 150, platform: 'x' },
  { side: 'opp', level: 'state', angle: 40, platform: 'reddit' },
]
// Ring radius in % of the radar: national the outer ring, state the inner.
const RING = { national: 40, state: 22 }
const AMBIENT = [[-120, 40], [80, 40], [-80, 22], [260, 22], [10, 40]]
const at = (angle, r) => ({ left: `${50 + r * Math.cos((angle * Math.PI) / 180)}%`, top: `${50 + r * Math.sin((angle * Math.PI) / 180)}%` })

const WORD_MS = 95
const HOLD_MS = 2600

/** True while the element is on screen and the tab is visible. */
function useOnScreen(ref) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setOn(true)
      return undefined
    }
    let seen = false
    const update = () => setOn(seen && !document.hidden)
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      update()
    }, { threshold: 0.25 })
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [ref])
  return on
}

/** The room's wall clock, in IST. */
function Clock({ lang }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
  return <span className="font-mono text-[13px] tabular-nums text-dark-muted">{fmt.format(now)} IST</span>
}

/**
 * The war room (landing). Every campaign keeps one: a room where the news is
 * watched, the other side is answered, and the message goes out the same hour.
 * The console on the right is a sample of /write doing that: stories arrive at
 * the national and state level, each lights its blip on the radar, and a post
 * for it writes itself in, word by word, for one of the four platforms.
 * Everything it shows is something the product does today.
 */
export default function WarRoom() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const k = (key, o) => t(`landing.warroom.${key}`, o)
  const ref = useRef(null)
  const visible = useOnScreen(ref)
  const still = prefersReducedMotion()

  const [contactOpen, setContactOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [words, setWords] = useState(still ? Infinity : 0)
  const reply = k(`reply${active + 1}`).split(' ')
  const done = words >= reply.length

  // Write the active story's reply in, hold it, then move to the next story.
  useEffect(() => {
    if (still || !visible) return undefined
    if (!done) {
      const id = setTimeout(() => setWords((w) => w + 1), WORD_MS)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => {
      setActive((a) => (a + 1) % ROWS.length)
      setWords(0)
    }, HOLD_MS)
    return () => clearTimeout(id)
  }, [still, visible, done, words])

  // The timer in the reply's corner counts while it is being written.
  const target = Number(k(`s${active + 1}`)) || 40
  const seconds = done ? target : Math.min(target, Math.round((words / Math.max(1, reply.length)) * target))

  const row = ROWS[active]
  const features = [1, 2, 3, 4]

  return (
    <section id="warroom" aria-labelledby="wr-h" className="flex scroll-mt-20 flex-col gap-8 px-4 pb-[clamp(64px,8vw,120px)] sm:px-[clamp(16px,4vw,48px)]">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 id="wr-h" className="hd lp-h2 text-[clamp(56px,8vw,128px)]">
          {k('h1')}
          <br />
          <span className="text-saffron">{k('h2')}</span>
        </h2>
        <span className="font-mono text-[14px] text-muted">{k('label')}</span>
      </div>

      <div ref={ref} className="wr-room relative overflow-hidden rounded-[28px] bg-ink text-dark-text sm:rounded-[36px]">
        {/* Ground: a faint grid, a saffron glow and a slow scan line. Decorative. */}
        <div aria-hidden="true" className="wr-grid absolute inset-0" />
        <div aria-hidden="true" className="absolute -top-48 -right-40 size-[560px] rounded-full bg-[#E2611C]/20 blur-[130px]" />
        <div aria-hidden="true" className="absolute -bottom-56 -left-40 size-[520px] rounded-full bg-[#2F5D9E]/18 blur-[130px]" />
        <div aria-hidden="true" className={cx('wr-scan absolute inset-x-0 top-0 h-28', visible && 'is-on')} />

        <div className="relative grid gap-10 p-5 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14 lg:p-14">
          {/* ── The message ── */}
          <div className="flex flex-col">
            <span className="inline-flex w-fit items-center gap-2.5 rounded-full border border-[#E2611C]/50 bg-[#E2611C]/12 py-1.5 pr-4 pl-3 font-mono text-[13px] font-semibold tracking-[.08em] text-[#F5C49A] uppercase">
              <span className="relative flex size-2.5">
                <span className="wr-ping absolute inline-flex size-full rounded-full bg-[#F07A1A]" />
                <span className="relative inline-flex size-2.5 rounded-full bg-[#F07A1A]" />
              </span>
              {k('live')} · {k('eyebrow')}
            </span>

            <p className="hd mt-6 mb-0 text-[clamp(34px,4.4vw,58px)] leading-[1] font-semibold">
              {k('title1')} <span className="text-saffron">{k('title2')}</span>
            </p>
            <p className="bd mt-5 mb-0 max-w-[540px] text-[18px] leading-[1.65] text-dark-muted sm:text-[20px]">{k('sub')}</p>

            <ol className="m-0 mt-8 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-2">
              {features.map((n, i) => (
                <li
                  key={n}
                  className={cx('wr-feat group flex gap-3.5 rounded-2xl border border-dark-line bg-[rgba(243,238,228,.04)] p-4', visible && 'is-in')}
                  style={{ '--d': `${i * 90}ms` }}
                >
                  <span aria-hidden="true" className="font-display text-[30px] leading-[.9] font-bold text-saffron transition-transform duration-500 group-hover:-rotate-6">0{n}</span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="font-serif text-[17px] leading-snug font-bold">{k(`f${n}Title`)}</span>
                    <span className="text-[14.5px] leading-snug text-dark-muted">{k(`f${n}Body`)}</span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
              <RollButton onClick={() => setContactOpen(true)} variant="accent" size="lg" aria-haspopup="dialog">{k('cta')}</RollButton>
              <span className="text-[15px] text-dark-muted">{k('note')}</span>
            </div>
          </div>

          {/* ── The console: a sample of the screen, not live data ── */}
          <div aria-hidden="true" className="relative isolate min-w-0 self-center">
            <div className={cx('wr-console relative overflow-hidden rounded-[24px] border border-dark-line bg-[#1C1813]/95 shadow-[0_40px_90px_-30px_rgba(0,0,0,.85)]', visible && 'is-on')}>
              <div className="flex items-center gap-2.5 border-b border-dark-line px-5 py-3.5">
                <span className="size-2.5 rounded-full bg-[#C2412D]" />
                <span className="size-2.5 rounded-full bg-[#F5A524]" />
                <span className="size-2.5 rounded-full bg-[#2F8F5B]" />
                <span className="ml-1.5 truncate font-mono text-[12.5px] font-semibold tracking-[.08em] text-[#CFC4B4] uppercase">{k('console')}</span>
                <span className="ml-auto hidden sm:inline"><Clock lang={lang} /></span>
                <span className="rounded-full border border-dark-line px-2.5 py-0.5 font-mono text-[11px] tracking-[.1em] text-dark-muted uppercase">{k('sample')}</span>
              </div>

              <div className="grid gap-4 p-4 sm:grid-cols-[168px_minmax(0,1fr)] sm:p-5">
                {/* Radar: national on the outer ring, state on the inner. */}
                <div className="hidden flex-col items-center gap-3 sm:flex">
                  <div className="relative aspect-square w-[156px] rounded-full border border-[#3B352D] bg-[radial-gradient(circle,rgba(226,97,28,.10)_0%,transparent_70%)]">
                    <span className="absolute inset-[10%] rounded-full border border-dashed border-[#3B352D]" />
                    <span className="absolute inset-[28%] rounded-full border border-dashed border-[#3B352D]" />
                    <span className="absolute top-0 left-1/2 h-full w-px bg-[#3B352D]/70" />
                    <span className="absolute top-1/2 left-0 h-px w-full bg-[#3B352D]/70" />
                    <span className={cx('wr-sweep absolute inset-0 rounded-full', visible && 'is-on')} />
                    {AMBIENT.map(([a, r], i) => (
                      <span key={i} className="wr-blip absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6B6358]" style={{ ...at(a, r), animationDelay: `${i * 0.5}s` }} />
                    ))}
                    {ROWS.map((r, i) => (
                      <span
                        key={i}
                        className={cx('wr-dot absolute -translate-x-1/2 -translate-y-1/2 rounded-full', i === active ? 'size-3.5' : 'size-2')}
                        style={{ ...at(r.angle, RING[r.level]), background: SIDE[r.side], boxShadow: i === active ? `0 0 0 5px ${SIDE[r.side]}33, 0 0 16px ${SIDE[r.side]}` : 'none', opacity: i === active ? 1 : 0.55 }}
                      />
                    ))}
                  </div>
                  <span className="flex flex-col items-center gap-1 font-mono text-[11.5px] tracking-[.06em] text-dark-muted uppercase">
                    <span>{k('ringOuter')} · {k('ringInner')}</span>
                    <span className="flex gap-3 normal-case">
                      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: SIDE.party }} />{k('party')}</span>
                      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: SIDE.opp }} />{k('opp')}</span>
                    </span>
                  </span>
                </div>

                {/* Incoming stories */}
                <div className="flex min-w-0 flex-col gap-2">
                  {ROWS.map((r, i) => {
                    const on = i === active
                    return (
                      <div
                        key={i}
                        className="wr-row flex items-center gap-3 rounded-xl border px-3 py-2.5"
                        style={{
                          borderColor: on ? `${SIDE[r.side]}88` : '#2A251F',
                          background: on ? `${SIDE[r.side]}1F` : 'rgba(243,238,228,.03)',
                          transform: on ? 'translateX(6px)' : 'none',
                        }}
                      >
                        <span className="h-9 w-[3px] shrink-0 rounded-full" style={{ background: SIDE[r.side] }} />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="truncate font-mono text-[11px] tracking-[.06em] uppercase" style={{ color: on ? SIDE[r.side] : '#8C8476' }}>
                            {k(r.level === 'state' ? `region${i + 1}` : 'national')} · {k(r.side === 'party' ? 'party' : 'opp')}
                          </span>
                          <span className="truncate font-serif text-[14.5px] font-bold">{k(`story${i + 1}`)}</span>
                        </span>
                        {on && !done && <span className="wr-typing shrink-0 font-mono text-[11px] text-[#F5C49A]">{k('writing')}</span>}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* The reply, writing itself in */}
              <div className="mx-4 mb-4 rounded-2xl border border-[#2F8F5B]/40 bg-[#2F8F5B]/[.08] p-4 sm:mx-5 sm:mb-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cx('wr-check grid size-6 place-items-center rounded-full text-[13px] font-bold', done ? 'is-done bg-[#2F8F5B] text-[#F3EEE4]' : 'bg-[#2A251F] text-dark-muted')}>
                    {done ? '✓' : '…'}
                  </span>
                  <span className="text-[14.5px] font-bold text-[#7BD3A1]">{done ? k('ready') : k('drafting')}</span>
                  <span className="font-mono text-[12px] tabular-nums text-dark-muted">· {k('seconds', { n: seconds })}</span>
                  <span className="ml-auto flex gap-1.5">
                    {PLATFORMS.map((p) => {
                      const tile = PLATFORM_BRAND[p]
                      const on = p === row.platform
                      return (
                        <span
                          key={p}
                          className="wr-tile grid size-7 place-items-center rounded-lg text-white"
                          style={{ background: tile.bg, border: tile.border ? `1px solid ${tile.border}` : undefined, opacity: on ? 1 : 0.4, transform: on ? 'translateY(-2px) scale(1.08)' : 'none' }}
                        >
                          <PlatformLogo platform={p} size={15} />
                        </span>
                      )
                    })}
                  </span>
                </div>
                {/* Word by word, never letter by letter: that would split Devanagari conjuncts. */}
                <p key={active} lang={lang} className="m-0 mt-3 min-h-[4.9em] font-serif text-[15px] leading-[1.65] text-[#EDE6DA]">
                  {reply.map((w, wi) => (
                    <span key={wi} className={cx('wr-word', wi < words ? 'is-in' : '')}>{w} </span>
                  ))}
                  {!done && <span className="wr-caret" />}
                </p>
              </div>
            </div>
            {/* A second screen behind: the room has more than one. */}
            <div className="absolute -top-3 -right-3 -z-10 hidden size-full rounded-[24px] border border-dark-line bg-[#1C1813]/60 lg:block" />
          </div>
        </div>
      </div>
      <WarRoomContact open={contactOpen} onClose={() => setContactOpen(false)} />
    </section>
  )
}
