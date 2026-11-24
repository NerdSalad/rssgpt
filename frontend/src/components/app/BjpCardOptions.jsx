import { useTranslation } from 'react-i18next'
import { cx, Icons } from '../sb'
import { BJP_LEADERS, BJP_REGIONS, BJP_TEMPLATES, bjpLeader, bjpLeaderName, MAX_TEAM } from '../../data/bjpLeaders'

/**
 * The BJP card's choices, above the look and the share buttons: the layout,
 * the two leaders in front (both required) and the round photos (none to
 * four). Nobody appears twice: a leader put in front leaves the round photos.
 * `bjp` is { value: {template, front, team}, set }.
 */

// A small drawing of each layout: where the words go and where the leaders stand.
function Thumb({ id }) {
  const words = 'rounded-[2px] bg-current opacity-70'
  const lead = 'rounded-t-full bg-saffron'
  if (id === 'poster') {
    return (
      <span className="relative block h-12 w-12 rounded-md border-[1.5px] border-current p-1">
        <span className={cx(words, 'absolute left-1 right-1 top-1 h-1.5')} />
        <span className={cx(words, 'absolute left-1 right-3 top-3.5 h-1.5')} />
        <span className={cx(lead, 'absolute bottom-1 left-1/2 h-5 w-6 -translate-x-1/2')} />
      </span>
    )
  }
  const left = id === 'mirror'
  return (
    <span className="relative block h-12 w-12 rounded-md border-[1.5px] border-current p-1">
      <span className={cx(words, 'absolute top-2 h-1.5 w-4', left ? 'right-1' : 'left-1')} />
      <span className={cx(words, 'absolute top-4.5 h-1.5 w-4', left ? 'right-1' : 'left-1')} />
      <span className={cx(words, 'absolute top-7 h-1 w-3', left ? 'right-2' : 'left-1')} />
      <span className={cx(lead, 'absolute bottom-1 h-7 w-4.5', left ? 'left-1' : 'right-1')} />
    </span>
  )
}

function LeaderSelect({ value, onChange, exclude = [], placeholder, label, lang, disabled = false }) {
  const { t } = useTranslation()
  return (
    <select
      aria-label={label}
      value={value || ''}
      disabled={disabled}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      className="h-12 w-full min-w-0 rounded-full border-[1.5px] border-ink bg-card px-4 text-[15px] font-semibold text-ink disabled:opacity-50"
    >
      {placeholder && <option value="">{placeholder}</option>}
      {BJP_REGIONS.map((r) => (
        <optgroup key={r} label={t(`app.image.bjp.regions.${r}`)}>
          {BJP_LEADERS.filter((l) => l.region === r && (l.slug === value || !exclude.includes(l.slug))).map((l) => (
            <option key={l.slug} value={l.slug}>{bjpLeaderName(l, lang)}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

export default function BjpCardOptions({ bjp }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const { template, front, team } = bjp.value
  const set = (patch) => bjp.set({ ...bjp.value, ...patch })

  const setFront = (i, slug) => {
    const next = [...front]
    next[i] = slug
    // The other slot keeps its leader unless it is the same one: then they swap.
    if (next[1 - i] === slug) next[1 - i] = front[i]
    set({ front: next, team: team.filter((s) => !next.includes(s)) })
  }
  const addTeam = (slug) => team.length < MAX_TEAM && !team.includes(slug) && set({ team: [...team, slug] })
  const removeTeam = (slug) => set({ team: team.filter((s) => s !== slug) })

  return (
    <div className="flex flex-col gap-4 rounded-[14px] bg-paper-2 p-3">
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[14px] font-bold text-ink">{t('app.image.bjp.template')}</legend>
        <div role="radiogroup" aria-label={t('app.image.bjp.template')} className="grid grid-cols-3 gap-2">
          {BJP_TEMPLATES.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={template === id}
              onClick={() => set({ template: id })}
              className={cx(
                'flex flex-col items-center gap-1.5 rounded-[12px] border-[1.5px] px-1 py-2.5 text-[13px] font-semibold transition-colors',
                template === id ? 'border-saffron-deep bg-saffron-tint text-ink' : 'border-ink/30 bg-card text-ink-2 hover:border-ink',
              )}
            >
              <Thumb id={id} />
              {t(`app.image.bjp.templates.${id}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[14px] font-bold text-ink">{t('app.image.bjp.front')}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <label key={i} className="flex min-w-0 flex-col gap-1">
              <span className="text-[13px] text-muted">{t(`app.image.bjp.front${i + 1}`)}</span>
              <LeaderSelect value={front[i]} onChange={(s) => setFront(i, s)} label={t(`app.image.bjp.front${i + 1}`)} lang={lang} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 flex w-full items-baseline justify-between p-0 text-[14px] font-bold text-ink">
          {t('app.image.bjp.team')}
          <span className="text-[13px] font-semibold text-muted">{team.length}/{MAX_TEAM}</span>
        </legend>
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
          exclude={[...front, ...team]}
          placeholder={team.length >= MAX_TEAM ? t('app.image.bjp.teamFull') : t('app.image.bjp.teamAdd')}
          label={t('app.image.bjp.teamAdd')}
          lang={lang}
          disabled={team.length >= MAX_TEAM}
        />
      </fieldset>
    </div>
  )
}
