// The three plans side by side (a swipe row on a phone), priced for the chosen region.
import { useTranslation } from 'react-i18next'
import { PERIODS, PLAN_IDS, PRICES, REGIONS, priceOf } from '../../api/scheduler'
import { cx, Icons, PillGroup, Select } from '../sb'

const STACK = { ek: [3], do: [1, 2], sampoorn: [1, 2, 0, 3] }
const POS = [['30px', '8px', '0deg'], ['8px', '12px', '-10deg'], ['50px', '6px', '9deg'], ['28px', '0px', '-2deg']]

/** A small pile of cards: one, two, or a fan, for how much a plan sends. */
function Pile({ plan }) {
  return (
    <span aria-hidden="true" className="relative block h-[72px] w-[96px] shrink-0">
      {STACK[plan].map((k) => (
        <span
          key={k}
          className="absolute h-[58px] w-[46px] overflow-hidden rounded-[7px] border-[1.5px] border-ink bg-card shadow-[0_6px_12px_-8px_rgba(0,0,0,.6)]"
          style={{ left: POS[k][0], top: POS[k][1], transform: `rotate(${POS[k][2]})` }}
        >
          <span className="block h-3.5 bg-saffron" />
          <span className="mx-1.5 mt-1.5 block h-1 rounded bg-ink" />
          <span className="mx-1.5 mt-1 block h-1 w-[22px] rounded bg-ink" />
        </span>
      ))}
    </span>
  )
}

export function RegionPicker({ region, onChange }) {
  const { t } = useTranslation()
  return (
    <label className="flex flex-col gap-1.5">
      <span className="sched-eyebrow text-[12px] font-semibold text-muted">{t('scheduler.plans.region')}</span>
      <Select value={region} onChange={(e) => onChange(e.target.value)} aria-label={t('scheduler.plans.region')} className="h-12 min-w-[230px] bg-card">
        {REGIONS.map((r) => <option key={r} value={r}>{`${t(`scheduler.regions.${r}`)} · ${PRICES[r].ek.month.label.replace(/[\d.]+$/, '').trim()}`}</option>)}
      </Select>
    </label>
  )
}

/** Pay every week, month or year; the year says it has two months free. */
export function PeriodPicker({ period, onChange, className }) {
  const { t } = useTranslation()
  return (
    <div className={cx('flex flex-wrap items-center gap-3', className)}>
      <span className="sched-eyebrow text-[12px] font-semibold text-muted">{t('scheduler.plans.billing')}</span>
      <PillGroup
        label={t('scheduler.plans.billing')}
        value={period}
        onChange={onChange}
        options={PERIODS.map((p) => ({ value: p, label: t(`scheduler.plans.periods.${p}`) }))}
      />
      <span className={cx('rounded-full px-3 py-1 text-[13px] font-semibold transition-colors', period === 'year' ? 'bg-saffron text-ink' : 'bg-saffron-tint text-saffron-deep')}>
        {t('scheduler.plans.periods.year')} · {t('scheduler.plans.yearSave')}
      </span>
    </div>
  )
}

export default function PlanCards({ region, period = 'month', selected, onPick, cta }) {
  const { t } = useTranslation()
  return (
    <div className="sched-noscroll -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pt-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
      {PLAN_IDS.map((id) => {
        const p = priceOf(region, id, period)
        const dark = id === 'do'
        const sel = selected === id
        const name = t(`scheduler.names.${id}`)
        return (
          <article
            key={id}
            className={cx(
              'sched-plan relative flex w-[300px] shrink-0 snap-center flex-col gap-3.5 rounded-[26px] p-6 md:w-auto md:py-5',
              dark ? 'bg-ink text-paper' : 'bg-card text-ink',
              sel ? 'border-[3px] border-saffron shadow-[0_30px_50px_-30px_rgba(226,97,28,.75)]' : dark ? 'border-[3px] border-ink' : 'border-[1.5px] border-line',
            )}
          >
            {dark && <span className="absolute -top-3.5 left-6 rounded-full bg-saffron px-3 py-1 text-[13px] font-semibold text-ink">{t('scheduler.plans.popular')}</span>}
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col">
                <h2 className="hd m-0 text-[36px] leading-none">{name}</h2>
                <span className={cx('text-[16px]', dark ? 'text-dark-muted' : 'text-muted')}>{t(`scheduler.plans.tags.${id}`)}</span>
              </div>
              <Pile plan={id} />
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-[46px] leading-none font-bold">{p.label}</span>
              {p.regular_label && <s className={cx('font-display text-[22px]', dark ? 'text-dark-muted' : 'text-muted')}>{p.regular_label}</s>}
              <span className={cx('text-[16px]', dark ? 'text-dark-muted' : 'text-muted')}>{t(`scheduler.plans.per.${period}`)}</span>
            </div>
            {period !== 'month' && (
              <span className={cx('-mt-2 text-[14px]', dark ? 'text-dark-muted' : 'text-muted')}>
                {period === 'year' ? t('scheduler.plans.yearNote', { price: p.monthly_label }) : t('scheduler.plans.weekNote')}
              </span>
            )}
            {p.regular_label && (
              <span className={cx('-mt-2 self-start rounded-full px-2.5 py-0.5 text-[13px] font-semibold', dark ? 'bg-[#3B2A1E] text-[#F4A574]' : 'bg-saffron-tint text-saffron-deep')}>
                {t('scheduler.plans.offer')}
              </span>
            )}
            <ul className={cx('m-0 flex list-none flex-col gap-2 border-t p-0 pt-3.5', dark ? 'border-dark-line' : 'border-line')}>
              {t(`scheduler.plans.feats.${id}`).map(([kind, text]) => (
                <li
                  key={text}
                  className={cx(
                    'flex gap-2.5 text-[16px] leading-snug',
                    kind === 'n' && (dark ? 'text-dark-muted' : 'text-muted'),
                    // A feature worth pointing out (Do's captions): a saffron band behind it.
                    kind === 'h' && '-mx-2.5 rounded-[12px] bg-saffron px-2.5 py-2 font-semibold text-ink',
                  )}
                >
                  <span aria-hidden="true" className={cx('grid size-[22px] shrink-0 place-items-center rounded-full', kind === 'y' ? 'bg-saffron text-ink' : kind === 'h' ? 'bg-ink text-saffron' : 'border border-current')}>
                    {kind !== 'n' ? <Icons.Check size={13} /> : <span className="h-px w-2 bg-current" />}
                  </span>
                  <span>{kind === 'n' && <span className="sr-only-sb">✗ </span>}{text}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onPick(id)}
              aria-pressed={sel}
              className={cx(
                'mt-auto inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 font-display text-[20px] font-semibold transition-transform duration-200 active:scale-[.98]',
                sel ? 'bg-saffron text-ink' : dark ? 'bg-paper text-ink' : 'bg-ink text-paper',
              )}
            >
              {cta ? cta(id, sel) : t('scheduler.plans.choose', { name })}
              <Icons.ArrowRight size={18} />
            </button>
          </article>
        )
      })}
    </div>
  )
}
