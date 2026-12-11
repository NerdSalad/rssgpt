import { useTranslation } from 'react-i18next'
import { regionName } from '../../data/regions'
import { cx, Dropdown } from '../sb'
import { LEVELS, radioKeys } from './feedShared.jsx'

const svg = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

const LEVEL_ICON = {
  // A pillared house: the Centre.
  national: <svg {...svg}><path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></svg>,
  // A pin: one state.
  state: <svg {...svg}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
}

/**
 * Which level of politics the feed shows: national (the party's central
 * channels) or state (its state units), as a two-way switch whose ink thumb
 * slides between the halves. Under "state", the states that have stories
 * follow as chips; the writer's own state is marked, and is the default.
 *
 * `asDropdown` shows the states as one dropdown instead of chips (the desktop filter bar).
 *
 * `part` draws only the switch or only the chips, for the desktop feed, which
 * puts a small switch (`small`) at the end of the headline row so the stories
 * still start high on a laptop. On a phone (`compact`) both stack above the search.
 */
export default function LevelBar({ level, onLevel, levelCounts, region, onRegion, regions, userState, compact = false, small = false, part = 'both', asDropdown = false }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const values = regions.map((r) => r.region)
  const regionValues = ['all', ...values]
  const missingOwn = level === 'state' && userState && !values.includes(userState)
  const note = missingOwn && (
    <p className="m-0 flex items-start gap-2 text-[14px] text-muted">
      <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full border-[1.5px] border-saffron" />
      {t('app.feed.levels.notYet', { state: regionName(userState, lang) })}
    </p>
  )
  // The note alone, for a filter bar that shows the states as a dropdown.
  if (part === 'note') return note || null
  const showSwitch = part !== 'regions'
  const showRegions = part !== 'switch' && level === 'state'
  if (!showSwitch && !showRegions) return null

  return (
    <div className={cx('flex flex-col gap-2.5', small && 'shrink-0')}>
      {showSwitch && (
      <div
        role="radiogroup"
        aria-label={t('app.feed.levels.label')}
        className={cx(
          'level-switch relative grid grid-cols-2 border-[1.5px] border-ink bg-card',
          small ? 'rounded-full p-1' : 'rounded-[20px] p-1.5',
        )}
        onKeyDown={(e) => radioKeys(e, LEVELS, level, onLevel)}
      >
        <span aria-hidden="true" className={cx('level-thumb', small && 'is-small')} style={{ transform: level === 'state' ? 'translateX(100%)' : 'none' }} />
        {LEVELS.map((id) => {
          const on = level === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onLevel(id)}
              className={cx(
                'level-opt sb-press relative z-[1] flex items-center text-left',
                small ? 'min-h-11 gap-2 rounded-full pr-2 pl-1.5' : 'gap-2.5 rounded-[15px]',
                !small && (compact ? 'min-h-[54px] px-3' : 'min-h-[64px] px-4'),
                on ? 'text-paper' : 'text-ink hover:bg-paper-2',
              )}
            >
              <span className={cx('level-ico grid shrink-0 place-items-center', small ? 'size-8 rounded-full' : compact ? 'size-9 rounded-xl' : 'size-10 rounded-xl', on ? 'bg-saffron text-ink' : 'bg-paper-2 text-saffron-deep')}>
                {LEVEL_ICON[id]}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cx('font-display leading-none font-bold', small ? 'text-[19px]' : compact ? 'text-[21px]' : 'text-[24px]')}>{t(`app.feed.levels.${id}`)}</span>
                {!compact && !small && (
                  <span className={cx('truncate text-[13.5px]', on ? 'text-[#CFC4B4]' : 'text-muted')}>
                    {t(`app.feed.levels.${id}Body`)}
                  </span>
                )}
              </span>
              <span
                className="shrink-0 rounded-full px-2 py-0.5 font-mono text-[13px] font-semibold"
                style={on ? { background: '#F3EEE4', color: '#15120E' } : { background: '#EAE3D6', color: '#3B352D' }}
              >
                {levelCounts[id] || 0}
              </span>
            </button>
          )
        })}
      </div>
      )}

      {showRegions && asDropdown && (
        <Dropdown
          ariaLabel={t('app.feed.levels.regions')}
          value={region}
          onChange={onRegion}
          options={regionValues.map((r) => {
            const count = r === 'all' ? regions.reduce((n, x) => n + x.count, 0) : regions.find((x) => x.region === r)?.count || 0
            const name = r === 'all' ? t('app.feed.levels.allRegions') : regionName(r, lang)
            return { value: r, label: `${name} (${count})${r === userState ? ` · ${t('app.feed.levels.yours')}` : ''}` }
          })}
          fit
          className="shrink-0"
          buttonClassName="h-11 border-[1.5px] border-ink font-semibold"
        />
      )}
      {showRegions && !asDropdown && (
        <div className="level-drop flex flex-col gap-2">
          <div
            role="radiogroup"
            aria-label={t('app.feed.levels.regions')}
            className={cx('flex gap-2', compact ? '-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]' : 'flex-wrap')}
            onKeyDown={(e) => radioKeys(e, regionValues, region, onRegion)}
          >
            {regionValues.map((r, i) => {
              const on = region === r
              const count = r === 'all' ? regions.reduce((n, x) => n + x.count, 0) : regions.find((x) => x.region === r)?.count || 0
              const mine = r === userState
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  onClick={() => onRegion(r)}
                  className={cx(
                    'level-chip inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-[1.5px] px-4 text-[15px] font-semibold whitespace-nowrap',
                    on ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-ink',
                  )}
                  style={{ '--i': i }}
                >
                  {mine && <span aria-hidden="true" className={cx('size-2 rounded-full', on ? 'bg-saffron shadow-[0_0_8px_#E2611C]' : 'bg-saffron')} />}
                  {r === 'all' ? t('app.feed.levels.allRegions') : regionName(r, lang)}
                  {mine && <span className="sr-only-sb">({t('app.feed.levels.yours')})</span>}
                  <span className={cx('font-mono text-[12.5px]', on ? 'text-[#CFC4B4]' : 'text-muted')}>{count}</span>
                </button>
              )
            })}
          </div>
          {note}
        </div>
      )}
    </div>
  )
}
