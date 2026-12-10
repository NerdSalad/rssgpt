// The schedule's form: where to send, what to send, when. Its parts change with the plan:
// Ek one story choice, Do two, Sampoorn filters and extras; WhatsApp or email (both on Sampoorn);
// one time a day (two on Sampoorn). The card's look and the writer's photo and name are for all.
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { PLAN_RULES, TIMES } from '../../api/scheduler'
import { STATE_NAMES } from '../../data/indianStatesCities'
import { regionName } from '../../data/regions'
import { cx, Icons, Select, TextInput } from '../sb'
import { ChatIcon, Chip, MailIcon, Section } from './shared'
import { profileRole, timeLabel } from './format'

const QUICK_TIMES = ['06:00', '07:00', '08:00', '09:00', '13:00', '18:00', '21:00']

/** What goes with each image: the "vistar se" slide (Sampoorn), a caption and hashtags (Do and Sampoorn). */
function WithEach({ form, set, rules }) {
  const { t } = useTranslation()
  const keys = [...(rules.slide ? ['slide'] : []), 'caption', 'hashtags']
  return (
    <div className="flex flex-col gap-1 rounded-[18px] border-[1.5px] border-line bg-paper p-4">
      <Label>{t('scheduler.form.withEach')}</Label>
      {keys.map((k) => (
        <Switch key={k} on={!!form.extras[k]} onClick={() => set({ extras: { ...form.extras, [k]: !form.extras[k] } })}>{t(`scheduler.form.${k}`)}</Switch>
      ))}
      <div className="flex min-h-11 items-center justify-between gap-3 text-[16px]">
        {t('scheduler.form.captionLang')}
        <span className="flex rounded-full border-[1.5px] border-ink p-[3px]">
          {[['hi', 'हिंदी'], ['en', 'English']].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={form.caption_lang === v} onClick={() => set({ caption_lang: v })} className={cx('min-h-9 rounded-full px-3 text-[14px] font-semibold', form.caption_lang === v && 'bg-ink text-paper')}>{l}</button>
          ))}
        </span>
      </div>
    </div>
  )
}

function Label({ children }) {
  return <span className="text-[13px] font-semibold text-muted">{children}</span>
}

/** A dropdown with its label; once something is picked, a green tick before it says so. */
function Picked({ label, value, onChange, invalid, children }) {
  const on = value != null && value !== ''
  // The open one is lifted over the dropdowns below it (its list would otherwise slide under the next one).
  return (
    <div className="relative flex flex-col gap-1.5 focus-within:z-30">
      <Label>{label}</Label>
      <div className="relative">
        <Select value={value || ''} onChange={onChange} invalid={invalid} aria-label={label} className={cx('h-12 bg-card', on && 'border-success! pl-12!')}>
          {children}
        </Select>
        {on && (
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 grid size-6 -translate-y-1/2 place-items-center rounded-full bg-success text-white">
            <Icons.Check size={14} />
          </span>
        )}
      </div>
    </div>
  )
}

function ChoiceCard({ choice, index, titled, onChange, userState, error }) {
  const { t, i18n } = useTranslation()
  const set = (patch) => onChange({ ...choice, ...patch })
  const state = choice.state || userState || ''
  return (
    <div className="flex flex-col gap-3 rounded-[18px] border-[1.5px] border-line bg-paper p-4">
      {titled && <b className="font-display text-[22px] leading-none">{t('scheduler.form.story', { n: index + 1 })}</b>}
      <Picked label={t('scheduler.form.whose')} value={choice.source} onChange={(e) => set({ source: e.target.value })}>
        {['party', 'opposition'].map((v) => <option key={v} value={v}>{t(`scheduler.form.${v}`)}</option>)}
      </Picked>
      {choice.source === 'opposition' && (
        <div className="sched-rise relative focus-within:z-30">
          <Picked label={t('scheduler.form.whichOpp')} value={choice.opposition} onChange={(e) => set({ opposition: e.target.value })}>
            {[['all', 'oppAll'], ['congress', 'congress'], ['samajwadi', 'samajwadi']].map(([v, k]) => <option key={v} value={v}>{t(`scheduler.form.${k}`)}</option>)}
          </Picked>
        </div>
      )}
      <Picked
        label={t('scheduler.form.level')}
        value={choice.level}
        onChange={(e) => set(e.target.value === 'state' ? { level: 'state', state } : { level: 'national', state: null })}
      >
        <option value="national">{t('scheduler.form.national')}</option>
        <option value="state">{t('scheduler.form.stateLevel')}</option>
      </Picked>
      {choice.level === 'state' && (
        <div className="sched-rise relative focus-within:z-30">
          <Picked label={t('scheduler.form.whichState')} value={choice.state} onChange={(e) => set({ state: e.target.value })} invalid={error === 'state'}>
            <option value="">{t('scheduler.form.pickState')}</option>
            {STATE_NAMES.map((v) => <option key={v} value={v}>{regionName(v, i18n.language)}</option>)}
          </Picked>
        </div>
      )}
    </div>
  )
}

function Switch({ on, onClick, children }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex min-h-11 items-center justify-between gap-3 text-left text-[16px] text-ink">
      {children}
      <span className={cx('flex h-[26px] w-11 shrink-0 items-center rounded-full p-[3px] transition-colors duration-200', on ? 'justify-end bg-saffron' : 'justify-start bg-line')}>
        <span className="size-5 rounded-full bg-white shadow" />
      </span>
    </button>
  )
}

const TURN_BTN = 'grid size-11 place-items-center rounded-full border-[1.5px] border-ink text-ink hover:bg-ink hover:text-paper'

function PhotoRow({ photo, author, role, card, onCard }) {
  const { t } = useTranslation()
  const file = useRef(null)
  return (
    <div className="flex flex-col gap-3">
      <Label>{t('scheduler.form.you')}</Label>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-saffron font-display text-[24px] font-bold text-ink">
          {photo.value ? <img src={photo.value} alt="" className="size-full object-cover object-top" /> : (author || 'R').slice(0, 1)}
        </span>
        <div className="flex flex-wrap gap-2">
          {photo.device && !photo.value && (
            <button type="button" onClick={photo.useDevice} className="min-h-11 rounded-full bg-ink px-4 text-[15px] font-semibold text-paper">{t('scheduler.form.photoUse')}</button>
          )}
          <button type="button" disabled={photo.busy} onClick={() => file.current?.click()} className="min-h-11 rounded-full border-[1.5px] border-ink px-4 text-[15px] font-semibold">
            {photo.busy ? t('scheduler.form.photoWorking') : photo.value ? t('scheduler.form.photoChange') : t('scheduler.form.photoAdd')}
          </button>
          {photo.value && !photo.busy && (
            <>
              <button type="button" onClick={() => photo.turn(-1)} className={TURN_BTN} aria-label={t('app.image.photoTurnLeft')} title={t('app.image.photoTurnLeft')}><Icons.RotateLeft size={19} /></button>
              <button type="button" onClick={() => photo.turn(1)} className={TURN_BTN} aria-label={t('app.image.photoTurnRight')} title={t('app.image.photoTurnRight')}><Icons.RotateRight size={19} /></button>
              <button type="button" onClick={photo.remove} className="min-h-11 px-2 text-[15px] font-semibold text-ink-2 underline underline-offset-4">{t('scheduler.form.photoRemove')}</button>
            </>
          )}
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) photo.add(f) }} />
        </div>
      </div>
      <p className="m-0 text-[13px] text-muted">{t('scheduler.form.photoNote')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <Label>{t('scheduler.form.name')}</Label>
          <TextInput value={card.name} placeholder={author} maxLength={60} onChange={(e) => onCard({ name: e.target.value })} className="h-12" />
        </label>
        <label className="flex flex-col gap-1.5">
          <Label>{t('scheduler.form.role')}</Label>
          <TextInput value={card.role} placeholder={role} maxLength={60} onChange={(e) => onCard({ role: e.target.value })} className="h-12" />
        </label>
      </div>
    </div>
  )
}

export default function ScheduleForm({ form, onChange, user, photo, errors = {} }) {
  const { t, i18n } = useTranslation()
  const rules = PLAN_RULES[form.plan]
  const set = (patch) => onChange({ ...form, ...patch })
  const both = rules.channelsMax === 2
  const showWa = form.channels.includes('whatsapp')
  const showMail = form.channels.includes('email')
  const filters = form.filters || {}
  const toggleIn = (list, v) => (list.includes(v) ? (list.length > 1 ? list.filter((x) => x !== v) : list) : [...list, v])
  const pickTime = (v) => {
    if (rules.timesMax === 1) return set({ times: [v] })
    const has = form.times.includes(v)
    const next = has ? (form.times.length > 1 ? form.times.filter((x) => x !== v) : form.times) : [...form.times, v].slice(-2)
    set({ times: [...next].sort() })
  }
  const extraTime = form.times.find((x) => !QUICK_TIMES.includes(x))

  return (
    <div className="flex flex-col gap-5">
      <Section n="1" title={t('scheduler.form.where')} hint={both ? t('scheduler.form.whereBoth') : t('scheduler.form.whereOne')}>
        {/* Ek and Do: one of the two (a radio). Sampoorn: either or both (each a tick box; one stays on). */}
        <div role={both ? 'group' : 'radiogroup'} aria-label={t('scheduler.form.where')} className="grid gap-3 sm:grid-cols-2">
          {[['whatsapp', 'wa', ChatIcon], ['email', 'mail', MailIcon]].map(([id, k, Icon]) => {
            const on = form.channels.includes(id)
            return (
              <button
                key={id}
                type="button"
                role={both ? 'checkbox' : 'radio'}
                aria-checked={on}
                onClick={() => set({ channels: both ? toggleIn(form.channels, id) : [id] })}
                className={cx('flex items-center gap-3.5 rounded-[18px] p-3.5 text-left transition-colors', on ? 'border-2 border-saffron bg-[#FFF6EE]' : 'border-[1.5px] border-line bg-white')}
              >
                <span className={cx('grid size-11 place-items-center rounded-xl text-ink', on ? 'bg-saffron' : 'bg-paper')}><Icon size={22} /></span>
                <span className="flex flex-col leading-tight"><b className="font-display text-[20px]">{t(`scheduler.form.${k}`)}</b><span className="text-[14px] text-muted">{t(`scheduler.form.${k}Hint`)}</span></span>
                {both ? (
                  <span className={cx('ml-auto grid size-[22px] place-items-center rounded-md border-2', on ? 'border-saffron bg-saffron text-white' : 'border-ink')}>{on && <Icons.Check size={14} />}</span>
                ) : (
                  <span className="ml-auto grid size-[22px] place-items-center rounded-full border-2 border-ink"><span className={cx('size-2.5 rounded-full', on && 'bg-saffron')} /></span>
                )}
              </button>
            )
          })}
        </div>
        <div className={cx('grid gap-3', showWa && showMail && 'sm:grid-cols-2')}>
          {showWa && (
            <label className="flex flex-col gap-1.5">
              <Label>{t('scheduler.form.waNumber')}</Label>
              <TextInput
                type="tel" inputMode="tel" autoComplete="tel" value={form.whatsapp || ''} invalid={errors.wa}
                placeholder="98xxxxxx21" onChange={(e) => set({ whatsapp: e.target.value.replace(/[^\d+ ]/g, '') })} className="h-12 font-mono"
              />
              <span className={cx('text-[13px]', errors.wa ? 'font-medium text-critical' : 'text-muted')}>{errors.wa ? t('scheduler.form.errors.wa') : t('scheduler.form.waNumberHint')}</span>
            </label>
          )}
          {showMail && (
            <label className="flex flex-col gap-1.5">
              <Label>{t('scheduler.form.email')}</Label>
              <TextInput type="email" autoComplete="email" value={form.email || ''} invalid={errors.mail} onChange={(e) => set({ email: e.target.value.trim() })} className="h-12" />
              {errors.mail && <span className="text-[13px] font-medium text-critical">{t('scheduler.form.errors.mail')}</span>}
            </label>
          )}
        </div>
        {showWa && (
          <label className={cx('flex items-start gap-2.5 text-[14px] leading-[1.45]', errors.optIn ? 'text-critical' : 'text-ink-2')}>
            <input type="checkbox" checked={form.wa_opt_in} onChange={(e) => set({ wa_opt_in: e.target.checked })} className="mt-0.5 size-[18px] shrink-0 accent-saffron" />
            {t('scheduler.form.optIn')}
          </label>
        )}
      </Section>

      <Section n="2" title={t('scheduler.form.what')} hint={t(`scheduler.form.whatHint.${form.plan}`)}>
        {rules.choices > 0 ? (
          <>
            <div className={cx('grid gap-3.5', rules.choices === 2 && 'lg:grid-cols-2')}>
              {form.choices.map((c, i) => (
                <ChoiceCard
                  key={i}
                  index={i}
                  choice={c}
                  titled={rules.choices === 2}
                  userState={user?.state}
                  error={errors[`choice${i}`]}
                  onChange={(next) => set({ choices: form.choices.map((x, j) => (j === i ? next : x)) })}
                />
              ))}
            </div>
            <p className="m-0 text-[14px] text-muted">{t('scheduler.form.pickNote')}</p>
            {rules.caption && <div className="lg:max-w-[50%]"><WithEach form={form} set={set} rules={rules} /></div>}
          </>
        ) : (
          <>
            <div className="grid gap-3.5 lg:grid-cols-2">
              <div className="flex flex-col gap-3 rounded-[18px] border-[1.5px] border-line bg-paper p-4">
                <Label>{t('scheduler.form.sources')}</Label>
                <div className="flex flex-wrap gap-2">
                  {[['bjp', 'bjp'], ['congress', 'congress'], ['samajwadi', 'samajwadi']].map(([v, k]) => {
                    const on = filters.parties?.includes(v)
                    return <Chip key={v} on={on} onClick={() => set({ filters: { ...filters, parties: toggleIn(filters.parties || [], v) } })}>{on ? <Icons.Check size={14} /> : <Icons.Plus size={14} />}{t(`scheduler.form.${k}`)}</Chip>
                  })}
                </div>
                <Label>{t('scheduler.form.level')}</Label>
                <div className="flex flex-wrap gap-2">
                  {['national', 'state'].map((v) => {
                    const on = filters.levels?.includes(v)
                    return <Chip key={v} on={on} onClick={() => set({ filters: { ...filters, levels: toggleIn(filters.levels || [], v) } })}>{on ? <Icons.Check size={14} /> : <Icons.Plus size={14} />}{t(v === 'national' ? 'scheduler.form.national' : 'scheduler.form.stateLevel')}</Chip>
                  })}
                </div>
                {filters.levels?.includes('state') && (
                  <Select
                    value={filters.states?.[0] || ''}
                    onChange={(e) => set({ filters: { ...filters, states: e.target.value ? [e.target.value] : [] } })}
                    aria-label={t('scheduler.form.states')}
                    className="h-12 bg-card"
                  >
                    <option value="">{t('scheduler.form.allStates')}</option>
                    {STATE_NAMES.map((s) => <option key={s} value={s}>{regionName(s, i18n.language)}</option>)}
                  </Select>
                )}
              </div>
              <WithEach form={form} set={set} rules={rules} />
            </div>
            <p className="m-0 text-[14px] text-muted">{t('scheduler.form.allNote')}</p>
          </>
        )}
        <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
          <Picked label={t('scheduler.form.look')} value={form.card.look} onChange={(e) => set({ card: { ...form.card, look: e.target.value } })}>
            {['dark', 'light'].map((v) => <option key={v} value={v}>{t(`scheduler.form.${v}`)}</option>)}
          </Picked>
          <Picked label={t('scheduler.form.layout')} value={form.card.layout} onChange={(e) => set({ card: { ...form.card, layout: e.target.value } })}>
            {['classic', 'banner', 'stage'].map((v) => <option key={v} value={v}>{t(`scheduler.form.${v}`)}</option>)}
          </Picked>
        </div>
        <div className="border-t border-line pt-4">
          <PhotoRow photo={photo} author={user?.name} role={profileRole(user)} card={form.card} onCard={(p) => set({ card: { ...form.card, ...p } })} />
        </div>
      </Section>

      <Section n="3" title={t('scheduler.form.when')} hint={rules.timesMax === 2 ? t('scheduler.form.whenTwo') : t('scheduler.form.whenOne')}>
        <div className="flex flex-wrap gap-2.5">
          {QUICK_TIMES.map((v) => {
            const l = timeLabel(v, t)
            const on = form.times.includes(v)
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => pickTime(v)}
                className={cx('flex min-h-14 min-w-[92px] flex-col items-center justify-center rounded-2xl border-[1.5px] px-3 leading-tight transition-colors', on ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-ink hover:border-ink')}
              >
                <b className="font-display text-[20px]">{l.clock}</b>
                <span className="text-[13px] opacity-80">{l.part}</span>
              </button>
            )
          })}
          <label className="flex min-h-14 items-center gap-2 rounded-2xl border-[1.5px] border-dashed border-muted px-3 text-[15px] text-ink-2">
            <span>{t('scheduler.form.more')}</span>
            <select
              value={extraTime || ''}
              onChange={(e) => e.target.value && pickTime(e.target.value)}
              className="h-10 rounded-lg border border-line bg-card px-2 font-mono text-[15px]"
              aria-label={t('scheduler.form.more')}
            >
              <option value="">--:--</option>
              {TIMES.filter((x) => !QUICK_TIMES.includes(x)).map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
        </div>
        <p className="m-0 text-[14px] text-muted">{t('scheduler.form.whenNote')}</p>
      </Section>
    </div>
  )
}
