import { useTranslation } from 'react-i18next'
import { Icons } from '../sb'
import { BJP_LEADERS, BJP_REGIONS, bjpLeader, bjpLeaderName, MAX_TEAM } from '../../data/bjpLeaders'

/**
 * The BJP card's choices, above the look and the share buttons: the two
 * leaders in front (both required) and the round photos (none to four). The
 * layout is one: the words on the left, the leaders on the right. Nobody appears twice: a leader put in front leaves the round photos.
 * `bjp` is { value: {front, team}, set }.
 */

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
  const { front, team } = bjp.value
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

    </div>
  )
}
