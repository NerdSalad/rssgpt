import { useTranslation } from 'react-i18next'
import { cx, Dropdown, Icons } from '../sb'
import { BJP_LEADERS, BJP_PICKABLE, BJP_REGIONS, bjpLeader, bjpLeaderName, MAX_TEAM, maxTeam, STAGE_MIDDLE, STAGE_SET } from '../../data/bjpLeaders'

/**
 * The BJP card's choices, above the look and the share buttons: the layout
 * ('classic': the words left, the leaders in circles right; 'banner': a rally
 * poster, four leaders in square tiles on top and one large on the right;
 * 'stage': the founders and six leaders on top, the lotus over a cream card),
 * the leaders in front and the small photos (none to four). Nobody appears
 * twice: a leader put in front leaves the small photos.
 * `bjp` is { value: {template, front, team}, set }.
 */

function LeaderSelect({ value, onChange, exclude = [], placeholder, label, lang, disabled = false, noneLabel = '' }) {
  const { t } = useTranslation()
  return (
    <Dropdown
      ariaLabel={label}
      value={value || ''}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(v) => (noneLabel || v) && onChange(v)}
      options={[...(noneLabel ? [{ value: '', label: noneLabel }] : []), ...BJP_REGIONS.map((r) => ({
        group: t(`app.image.bjp.regions.${r}`),
        options: BJP_LEADERS.filter((l) => l.region === r && (l.slug === value || !exclude.includes(l.slug)))
          .map((l) => ({ value: l.slug, label: bjpLeaderName(l, lang) })),
      }))]}
    />
  )
}

export default function BjpCardOptions({ bjp, section = 'all' }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  // A story about the opposition has one card of its own (no layout to choose; none to four leaders on top):
  // blue for the Congress, red for the Samajwadi Party, the writer's own photo large.
  if (bjp.against) {
    const picked = bjp.value.attackTeam || []
    const setPicked = (next) => bjp.set({ ...bjp.value, attackTeam: next })
    return (
      <div className="flex flex-col gap-1 rounded-[14px] bg-paper-2 p-3">
        <span className="text-[14px] font-bold text-ink">{t('app.image.bjp.attackTitle')}</span>
        <p className="m-0 text-[13.5px] leading-snug text-muted">{t(`app.image.bjp.attackNote.${bjp.against}`)}</p>
        <fieldset className="m-0 mt-2 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1 flex w-full items-baseline justify-between p-0 text-[14px] font-bold text-ink">
            {t('app.image.bjp.attackTeam')}
            <span className="text-[13px] font-semibold text-muted">{picked.length}/{MAX_TEAM}</span>
          </legend>
          <p className="m-0 text-[13px] text-muted">{t('app.image.bjp.attackTeamNote')}</p>
          {picked.length > 0 && (
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {picked.map((s) => (
                <li key={s} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card py-1 pl-1 pr-1.5 text-[14px] font-semibold text-ink">
                  <img src={`/post-card/leaders/${s}.webp`} alt="" className="size-8 rounded-full bg-saffron-tint object-cover" />
                  {bjpLeaderName(bjpLeader(s), lang)}
                  <button type="button" onClick={() => setPicked(picked.filter((x) => x !== s))} aria-label={t('app.image.bjp.remove', { name: bjpLeaderName(bjpLeader(s), lang) })} className="grid size-8 place-items-center rounded-full hover:bg-paper-2">
                    <Icons.Close size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <LeaderSelect
            value=""
            onChange={(s) => picked.length < MAX_TEAM && !picked.includes(s) && setPicked([...picked, s])}
            exclude={picked}
            placeholder={picked.length >= MAX_TEAM ? t('app.image.bjp.teamFull', { count: MAX_TEAM }) : t('app.image.bjp.teamAdd')}
            label={t('app.image.bjp.attackTeam')}
            lang={lang}
            disabled={picked.length >= MAX_TEAM}
          />
        </fieldset>
        {bjp.claim && (
          <label className="mt-1 flex min-h-10 cursor-pointer items-start gap-2.5 text-[14px] font-semibold text-ink">
            <input type="checkbox" className="mt-1 size-4 accent-[#F07A1A]" checked={bjp.claim.on} onChange={(e) => bjp.claim.set(e.target.checked)} />
            <span className="flex flex-col">
              {t('app.image.bjp.claimSwitch')}
              <span className="text-[13px] font-normal text-muted">{t('app.image.bjp.claimNote')}</span>
            </span>
          </label>
        )}
      </div>
    )
  }
  const { front, team: saved } = bjp.value
  const tpl = bjp.value.template
  const banner = tpl === 'banner'
  const stage = tpl === 'stage'
  const MAX = maxTeam(tpl)
  // On the stage card the five set leaders are not the writer's to count or remove:
  // a list saved before (or on another card) may hold them, and they are left out here.
  const team = stage ? saved.filter((s) => !STAGE_SET.includes(s)).slice(0, MAX) : saved
  const set = (patch) => bjp.set({ ...bjp.value, ...patch })

  const setFront = (i, slug) => {
    const next = [...front]
    next[i] = slug
    // The other slot keeps its leader unless it is the same one: then they swap.
    if (slug && next[1 - i] === slug) next[1 - i] = front[i]
    set({ front: next, team: team.filter((s) => !next.includes(s)) })
  }
  const addTeam = (slug) => team.length < MAX && !team.includes(slug) && set({ team: [...team, slug] })
  const removeTeam = (slug) => set({ team: team.filter((s) => s !== slug) })

  const showLayout = section === 'all' || section === 'layout'
  const showLeaders = section === 'all' || section === 'leaders'
  return (
    <div className={cx('flex flex-col gap-4', section === 'all' && 'rounded-[14px] bg-paper-2 p-3')}>
      {showLayout && (
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[14px] font-bold text-ink">{t('app.image.bjp.template')}</legend>
        <div role="radiogroup" aria-label={t('app.image.bjp.template')} className="grid grid-cols-3 gap-2">
          {BJP_PICKABLE.map((id) => {
            const on = (BJP_PICKABLE.includes(tpl) ? tpl : 'classic') === id
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ template: id, team: team.filter((s) => id !== 'stage' || !STAGE_SET.includes(s)).slice(0, maxTeam(id)) })}
                className={cx(
                  'flex min-h-12 flex-col items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] px-1 py-2 text-[13px] font-semibold transition-colors sm:flex-row sm:gap-2.5 sm:px-2 sm:text-[14px]',
                  on ? 'border-saffron-deep bg-saffron-tint text-ink' : 'border-ink/30 bg-card text-ink-2 hover:border-ink',
                )}
              >
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md bg-ink">
                  {id === 'stage' ? (
                    <svg width="26" height="26" viewBox="0 0 26 26">
                      {[1, 5.2, 9.4, 13.6, 17.8, 22].map((x) => <rect key={x} x={x} y="2" width="3.4" height="3.4" fill="#F07A1A" />)}
                      <rect x="5" y="11" width="16" height="11" rx="1.5" fill="#fff" />
                      <circle cx="13" cy="10" r="4" fill="#fff" stroke="#F07A1A" strokeWidth="1.6" />
                      <circle cx="4" cy="17" r="2.4" fill="#fbac1b" />
                      <circle cx="22" cy="17" r="2.4" fill="#fbac1b" />
                    </svg>
                  ) : id === 'banner' ? (
                    <svg width="26" height="26" viewBox="0 0 26 26">
                      {[1, 7, 13].map((x) => <rect key={x} x={x} y="3" width="5" height="5" rx="1" fill="#F07A1A" />)}
                      <circle cx="20" cy="11" r="3.2" fill="#fff" />
                      <path d="M14.5 21c0-4 2.5-6 5.5-6s5 2 5 6z" fill="#fff" />
                      <rect x="1" y="21" width="24" height="4" rx="1" fill="#F07A1A" />
                    </svg>
                  ) : (
                    <svg width="26" height="26" viewBox="0 0 26 26">
                      <rect x="2" y="6" width="10" height="3" rx="1" fill="#fff" />
                      <rect x="2" y="11" width="8" height="3" rx="1" fill="#fff" />
                      <circle cx="19" cy="9" r="5" fill="#F07A1A" />
                      <circle cx="17" cy="19" r="4" fill="#F07A1A" />
                    </svg>
                  )}
                </span>
                {t(`app.image.bjp.templates.${id}`)}
              </button>
            )
          })}
        </div>
      </fieldset>
      )}
      {showLeaders && (
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 flex w-full items-baseline justify-between p-0 text-[14px] font-bold text-ink">
          {t(stage ? 'app.image.bjp.teamStage' : banner ? 'app.image.bjp.teamBanner' : 'app.image.bjp.team')}
          <span className="text-[13px] font-semibold text-muted">{team.length}/{MAX}</span>
        </legend>
        {stage && <p className="m-0 text-[13px] text-muted">{t('app.image.bjp.stageMiddle', { name: bjpLeaderName(bjpLeader(STAGE_MIDDLE), lang), others: STAGE_SET.slice(1).map((s) => bjpLeaderName(bjpLeader(s), lang)).join(', ') })}</p>}
        {team.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {team.map((s) => (
              <li key={s} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card py-1 pl-1 pr-1.5 text-[14px] font-semibold text-ink">
                <img src={`/post-card/leaders/${s}.webp`} alt="" className="size-8 rounded-full bg-saffron-tint object-cover" />
                {bjpLeaderName(bjpLeader(s), lang)}
                <button type="button" onClick={() => removeTeam(s)} aria-label={t('app.image.bjp.remove', { name: bjpLeaderName(bjpLeader(s), lang) })} className="grid size-8 place-items-center rounded-full hover:bg-paper-2">
                  <Icons.Close size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <LeaderSelect
          value=""
          onChange={addTeam}
          exclude={stage ? [...STAGE_SET, ...team] : [...front, ...team]}
          placeholder={team.length >= MAX ? t('app.image.bjp.teamFull', { count: MAX }) : t('app.image.bjp.teamAdd')}
          label={t('app.image.bjp.teamAdd')}
          lang={lang}
          disabled={team.length >= MAX}
        />
      </fieldset>
      )}
      {/* The stage card has no leader in front: its lotus is there. */}
      {showLeaders && !stage && (
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[14px] font-bold text-ink">{t(banner ? 'app.image.bjp.frontBanner' : 'app.image.bjp.front')}</legend>
        <div className={cx('grid grid-cols-1 gap-2', !banner && 'sm:grid-cols-2')}>
          {(banner ? [0] : [0, 1]).map((i) => (
            <label key={i} className="flex min-w-0 flex-col gap-1">
              {!banner && <span className="text-[13px] text-muted">{t(`app.image.bjp.front${i + 1}`)}</span>}
              <LeaderSelect value={front[i] || ''} onChange={(s) => setFront(i, s)} label={t(`app.image.bjp.front${i + 1}`)} lang={lang} noneLabel={t('app.image.bjp.none')} />
            </label>
          ))}
        </div>
      </fieldset>
      )}

    </div>
  )
}
