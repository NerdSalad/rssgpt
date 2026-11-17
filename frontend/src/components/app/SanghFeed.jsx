import { useTranslation } from 'react-i18next'
import { cx, Icons } from '../sb'

const Dhwaj = ({ size = 22 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
    <path d="M8 3v27" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M9 4c5 1 9 3.5 15 4.5L17 12l7 3.5C18 17 13 15 9 15.5z" fill="#F07A1A" />
  </svg>
)

/**
 * /write for a swayamsevak: stories made from Sangh speeches, all of them
 * (no day window), newest first. Each opens the writer like a party story.
 */
export default function SanghFeed({ stories, loading, error, onSelect, onSwitch }) {
  const { t, i18n } = useTranslation()
  const dateline = new Intl.DateTimeFormat(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())
  const dayFmt = new Intl.DateTimeFormat(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })

  return (
    <section
      aria-labelledby="sangh-h"
      className="flex flex-col gap-6 px-4 pt-4 pb-28 sm:px-8 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:pt-3 lg:pb-12 min-[1280px]:grid-cols-[340px_minmax(0,1fr)]"
    >
      {/* The glowing banner: on top on a phone, the left panel on a desktop (like the neta rail). */}
      <aside className="sangh-banner relative overflow-hidden rounded-[28px] bg-ink p-6 text-paper sm:p-9 lg:sticky lg:top-[84px] lg:flex lg:min-h-[calc(100dvh-100px)] lg:flex-col lg:rounded-[24px] lg:p-7">
        <div aria-hidden="true" className="absolute -top-32 -right-24 size-[420px] rounded-full bg-[#E2611C]/25 blur-[110px]" />
        <div aria-hidden="true" className="sangh-rays absolute -right-24 -bottom-28 size-[380px] opacity-[.2] lg:right-auto lg:bottom-[14%] lg:left-1/2 lg:size-[440px] lg:-translate-x-1/2 lg:translate-y-1/2 lg:opacity-[.24]" />
        {/* Param Pujya Sarsanghchalak: rays behind, fading into the panel at the foot. */}
        <img
          src="/brand/sarsanghchalak.webp"
          alt=""
          aria-hidden="true"
          width="640"
          height="816"
          className="pointer-events-none absolute right-[-12px] bottom-0 h-[92%] w-auto max-w-[44%] object-contain object-right-bottom drop-shadow-[0_0_28px_rgba(240,122,26,.35)] sm:max-w-[38%] lg:right-0 lg:left-0 lg:mx-auto lg:h-auto lg:max-h-[52%] lg:w-[92%] lg:max-w-none lg:object-bottom"
          style={{ maskImage: 'linear-gradient(to bottom, #000 78%, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, #000 78%, transparent)' }}
        />
        <div className="relative flex flex-col gap-4 lg:gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E2611C]/50 bg-[#E2611C]/12 px-3 py-1 font-mono text-[12.5px] font-semibold tracking-[.08em] text-[#F5C49A] uppercase">
              <span className="text-paper"><Dhwaj size={16} /></span>
              {t('app.sangh.eyebrow')}
            </span>
            <span className="ml-auto font-mono text-[13px] text-dark-muted lg:ml-0 lg:w-full">{dateline}</span>
          </div>
          <h1 id="sangh-h" className="hd m-0 max-w-[60%] text-[clamp(34px,5.4vw,64px)] leading-[1] sm:max-w-[62%] lg:max-w-none lg:text-[44px] min-[1280px]:text-[50px]">
            {t('app.sangh.title1')} <span className="text-saffron">{t('app.sangh.title2')}</span>
          </h1>
          <p className="m-0 max-w-[58%] text-[15.5px] leading-relaxed text-dark-muted sm:max-w-[60%] sm:text-[18.5px] lg:max-w-none lg:text-[16.5px]">{t('app.sangh.sub')}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="hd m-0 text-[26px] leading-none text-saffron-deep sm:text-[30px]">{t('app.sangh.head')}</h2>
        {!loading && !error && (
          <span className="rounded-full bg-saffron-tint px-2.5 py-0.5 font-mono text-[13px] font-semibold text-saffron-deep">
            {t('app.feed.count', { count: stories.length })}
          </span>
        )}
        <button
          type="button"
          onClick={onSwitch}
          className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-ink px-4 text-[15px] font-semibold hover:bg-paper-2"
        >
          <Icons.Refresh size={16} />
          {t('app.audience.switch')}
        </button>
      </div>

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
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-3.5 p-0 md:grid-cols-2">
          {stories.map((s, i) => (
            <li
              key={s.id}
              className={cx('feed-rise feed-card relative flex flex-col overflow-hidden rounded-[22px] border border-line bg-card', i === 0 && 'md:col-span-2')}
              style={{ '--i': i, '--cat': '#E2611C', '--cat-deep': '#A23D0A' }}
            >
              <span aria-hidden="true" className="feed-bar h-1.5 shrink-0 bg-[linear-gradient(90deg,#E2611C,#F5A524)]" />
              <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
                <span className="flex items-center gap-2 text-[14px] text-muted">
                  <span className="rounded-full bg-saffron-tint px-2.5 py-0.5 text-[12.5px] font-semibold text-saffron-deep">{t('app.sangh.tag')}</span>
                  <span className="truncate">{s.source}</span>
                  {s.date && <span className="ml-auto shrink-0 font-mono text-[12.5px]">{dayFmt.format(s.date)}</span>}
                </span>
                <span className={cx('feed-hl pb-1 font-serif font-bold', i === 0 ? 'line-clamp-3 text-[24px]' : 'line-clamp-4 text-[19px]')}>{s.headline}</span>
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
      )}
      </div>
    </section>
  )
}
