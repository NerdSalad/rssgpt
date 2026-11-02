import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ISSUES } from '../../data/issues'
import { PARTY } from '../../data/partyRoles'
import { cx } from '../sb'
import { CAT, CAT_ICONS, radioKeys, TABS, WHEN } from './feedShared.jsx'
import Greeting from './Greeting.jsx'

const C58 = 2 * Math.PI * 26

/** The quota as a 58px ring with "left/total" inside (Addendum 3 A.3). */
export function QuotaCard({ quota }) {
  const { t } = useTranslation()
  if (!quota || quota.unlimited) return null
  const { remaining: left, limit: total } = quota
  const frac = total ? left / total : 0
  const text = t('app.feed.quotaLeft', { left, total })
  return (
    <div className="flex shrink-0 items-center gap-3.5 rounded-[18px] border border-[rgba(243,238,228,.12)] bg-[rgba(243,238,228,.05)] p-3.5" aria-label={t('app.quota', { n: left, limit: total })} role="group">
      <span className="relative grid size-[58px] shrink-0 place-items-center">
        <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true" className="absolute inset-0">
          <circle cx="29" cy="29" r="26" fill="none" stroke="rgba(243,238,228,.14)" strokeWidth="6" />
          <circle
            cx="29" cy="29" r="26" fill="none"
            stroke={left === 0 ? '#C2412D' : '#F07A1A'}
            strokeWidth="6" strokeLinecap="round"
            strokeDasharray={`${(C58 * frac).toFixed(1)} ${C58.toFixed(1)}`}
            transform="rotate(-90 29 29)"
          />
        </svg>
        <span aria-hidden="true" className="relative font-display text-[20px] leading-none font-bold">{left}/{total}</span>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5" aria-hidden="true">
        <span className="text-[15px] leading-tight font-semibold">{text}</span>
        <span className="text-[12.5px] text-[#CFC4B4]">{t('app.feed.reset')}</span>
      </span>
    </div>
  )
}

const PLATFORM_TILE = {
  x: { bg: '#15120E', label: 'X', border: 'rgba(243,238,228,.25)' },
  facebook: { bg: '#1877F2', label: 'f' },
  whatsapp: { bg: '#25D366', label: 'W' },
  instagram: { bg: 'linear-gradient(135deg,#F58529,#DD2A7B 50%,#8134AF)', label: 'IG' },
  reddit: { bg: '#FF4500', label: 'R' },
}

function RecentPosts({ posts }) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-0 shrink flex-col gap-2 overflow-hidden">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[12.5px] tracking-[.12em] text-[#CFC4B4] uppercase">{t('app.feed.recent')}</span>
        <Link to="/posts" className="rail-focus text-[13px] font-semibold text-[#F5A524] no-underline hover:underline">
          {t('app.feed.seeAll')} →
        </Link>
      </div>
      {posts.length === 0 ? (
        <p className="m-0 text-[13.5px] text-[#CFC4B4]">{t('app.feed.recentEmpty')}</p>
      ) : (
        // flex-wrap: an item that doesn't fit moves to a second, clipped column,
        // so a short screen shows fewer posts rather than half of one.
        <ul className="m-0 flex min-h-0 list-none flex-col flex-wrap gap-2 overflow-hidden p-0">
          {posts.map((p) => {
            const tile = PLATFORM_TILE[p.platform] || PLATFORM_TILE.x
            const posted = p.status === 'posted'
            return (
              <li key={p.id} className="w-full">
                <Link
                  to="/posts"
                  className="rail-focus flex min-h-11 items-center gap-2.5 rounded-xl bg-[rgba(243,238,228,.05)] px-2.5 py-2 text-paper no-underline hover:bg-[rgba(243,238,228,.09)]"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-[12px] font-bold text-white"
                    style={{ background: tile.bg, border: tile.border ? `1px solid ${tile.border}` : undefined }}
                  >
                    {tile.label}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14.5px]">{p.headline || p.text}</span>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold"
                    style={posted ? { color: '#7BD3A1', background: 'rgba(76,176,122,.2)' } : { color: '#F5C46A', background: 'rgba(245,165,36,.2)' }}
                  >
                    {posted ? t('app.feed.posted') : t('app.feed.draft')}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const railSelect =
  'rail-focus rail-select h-11 w-full appearance-none rounded-xl border border-[rgba(243,238,228,.16)] bg-[rgba(243,238,228,.05)] pr-9 pl-3.5 text-[14px] text-paper outline-none [&>option]:text-ink'

/**
 * Desktop left rail (Addendum 3 A.3): the party card, the three categories as
 * a radio group with counts, when / topic / kind filters, recent posts and
 * the quota ring. Sticky; scrolls on its own when the screen is short.
 */
export default function WriteRail({ tab, onTab, counts, when, onWhen, issue, onIssue, type, onType, recent, quota }) {
  const { t, i18n } = useTranslation()
  const en = i18n.language === 'en'
  return (
    <aside
      aria-label={t('app.feed.rail')}
      className="write-rail sticky top-[84px] flex h-[calc(100dvh-100px)] flex-col gap-4 overflow-y-auto rounded-[24px] p-5 text-paper"
    >
      {/* Party card */}
      <div className="flex shrink-0 items-center gap-3.5">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(140deg,#F07A1A,#B8470C)] shadow-[0_0_0_4px_rgba(240,122,26,.22)]">
          <img src={PARTY.symbol} alt="" width="36" height="36" className="size-9 object-contain" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className={cx('font-display text-[22px] leading-[1.05] font-bold', en && 'uppercase')}>{t('app.feed.partyName')}</span>
          <span className="text-[14px] text-[#CFC4B4]">{t('app.feed.partyTag')}</span>
        </span>
      </div>

      <Greeting />

      {/* Categories */}
      <div className="flex shrink-0 flex-col gap-2">
        <span id="rail-pick" className="font-mono text-[12.5px] tracking-[.12em] text-[#CFC4B4] uppercase">{t('app.feed.pick')}</span>
        <div role="radiogroup" aria-labelledby="rail-pick" className="flex flex-col gap-2" onKeyDown={(e) => radioKeys(e, TABS, tab, onTab)}>
          {TABS.map((id) => {
            const on = tab === id
            const c = CAT[id]
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => onTab(id)}
                className="rail-focus rail-cat flex min-h-16 items-center gap-3 rounded-2xl border px-3 text-left"
                style={on ? { background: c.btn, borderColor: c.btn, color: '#fff' } : { background: 'rgba(243,238,228,.05)', borderColor: 'rgba(243,238,228,.10)' }}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: on ? '#15120E' : 'rgba(243,238,228,.08)', color: on ? c.lead : '#F3EEE4' }}>
                  {CAT_ICONS[id]}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[16px] leading-tight font-semibold">{t(`app.feed.tabs.${id}`)}</span>
                  <span className={cx('truncate text-[13.5px]', on ? 'text-white/85' : 'text-[#CFC4B4]')}>{t(`app.feed.tabs.${id}Body`)}</span>
                </span>
                <span className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[13px] font-semibold" style={on ? { background: '#15120E', color: '#F3EEE4' } : { background: 'rgba(243,238,228,.10)' }}>
                  {counts[id] || 0}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* When */}
      <div className="flex shrink-0 flex-col gap-2">
        <span id="rail-when" className="font-mono text-[12.5px] tracking-[.12em] text-[#CFC4B4] uppercase">{t('app.feed.when')}</span>
        <div role="radiogroup" aria-labelledby="rail-when" className="grid grid-cols-3 gap-1.5" onKeyDown={(e) => radioKeys(e, WHEN, when, onWhen)}>
          {WHEN.map((w) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={when === w}
              tabIndex={when === w ? 0 : -1}
              onClick={() => onWhen(w)}
              className={cx(
                'rail-focus min-h-10 rounded-full border text-[14px] font-semibold',
                when === w ? 'border-paper bg-paper text-ink' : 'border-[rgba(243,238,228,.16)] text-paper hover:bg-[rgba(243,238,228,.06)]',
              )}
            >
              {w === 'week' ? t('app.feed.week') : t(`app.feed.${w}`)}
            </button>
          ))}
        </div>
        <label className="sr-only-sb" htmlFor="rail-topic">{t('app.feed.topic')}</label>
        <select id="rail-topic" value={issue || ''} onChange={(e) => onIssue(e.target.value || null)} className={railSelect}>
          <option value="">{t('app.write.allTopics')}</option>
          {ISSUES.map((i) => <option key={i.slug} value={i.slug}>{t(`issues.${i.slug}.title`)}</option>)}
        </select>
        <label className="sr-only-sb" htmlFor="rail-type">{t('app.feed.type')}</label>
        <select id="rail-type" value={type} onChange={(e) => onType(e.target.value)} className={railSelect}>
          {['all', 'news', 'press_conference'].map((k) => <option key={k} value={k}>{k === 'all' ? t('app.feed.allKinds') : t(`app.feed.types.${k}`)}</option>)}
        </select>
      </div>

      <span aria-hidden="true" className="h-px shrink-0 bg-[rgba(243,238,228,.10)]" />
      <RecentPosts posts={recent} />
      <div className="mt-auto" />
      <QuotaCard quota={quota} />
    </aside>
  )
}
