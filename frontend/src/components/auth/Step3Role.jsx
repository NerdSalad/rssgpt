import { useTranslation } from 'react-i18next'
import { LEVELS, MORCHA_POSTS, PARTY } from '../../data/partyRoles'
import { Checkbox, Field, Icons, RollButton, Select, cx } from '../sb'

// partyRoles gives the bare office ("President"); in English mode the small
// meaning line reads better with the level ("National President").
const GENERIC = new Set(['President', 'Vice President', 'General Secretary', 'Secretary', 'Treasurer', 'Spokesperson'])
const meaningOf = (level, role) => (GENERIC.has(role.en) ? `${level.en} ${role.en}` : role.en)

/** The locked party card: lotus on an ink circle, party name, "Party fixed". */
export function PartyCard({ lang, className }) {
  const { t } = useTranslation()
  return (
    <div className={cx('flex items-center gap-4 rounded-[20px] border border-line bg-card px-[18px] py-3.5', className)}>
      <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-ink">
        <img src={PARTY.symbol} alt="" width="34" height="34" className="h-[34px] w-auto" />
      </span>
      <strong className="flex-1 text-[18px] leading-[1.3]">{lang === 'hi' ? PARTY.hi : PARTY.en}</strong>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-paper-2 px-3 py-1 text-[13px] font-semibold text-ink-2">
        <Icons.Lock size={14} />
        {t('auth.signup.s3.partyFixed')}
      </span>
    </div>
  )
}

/** Step 3: level → role, morcha post, one-time confirmation. */
export default function Step3Role({ form, update, onContinue, headingRef }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const level = LEVELS.find((l) => l.id === form.level) || LEVELS[0]
  const isMorcha = level.id === 'morcha'

  const pickLevel = (id) => {
    const next = LEVELS.find((l) => l.id === id)
    update({ level: id, role: next.roles[0].id })
  }

  const onRoleKey = (e, i) => {
    const cols = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (cols === undefined) return
    e.preventDefault()
    const n = (i + cols + level.roles.length) % level.roles.length
    update({ role: level.roles[n].id })
    e.currentTarget.parentElement.children[n]?.focus()
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (form.confirmed) onContinue()
      }}
      className="flex flex-col gap-7"
    >
      <div className="flex flex-col gap-2">
        <h1 ref={headingRef} tabIndex={-1} className="hd m-0 text-[52px] outline-none sm:text-[64px]">
          {t('auth.signup.s3.title')}
        </h1>
        <p className="bd m-0 text-[17px] text-ink-2">{t('auth.signup.s3.sub')}</p>
      </div>

      <PartyCard lang={lang} />

      <fieldset className="m-0 flex flex-col border-0 p-0">
        <legend className="mb-3 p-0 text-[14px] font-semibold text-ink-2">{t('auth.signup.s3.level')}</legend>
        {/* Plain radio pills: the shared PillGroup's sliding indicator can't follow a wrapped row. */}
        <div role="radiogroup" aria-label={t('auth.signup.s3.level')} className="flex flex-wrap gap-2">
          {LEVELS.map((l, i) => {
            const on = l.id === level.id
            return (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => pickLevel(l.id)}
                onKeyDown={(e) => {
                  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
                  if (step === undefined) return
                  e.preventDefault()
                  const n = (i + step + LEVELS.length) % LEVELS.length
                  pickLevel(LEVELS[n].id)
                  e.currentTarget.parentElement.children[n]?.focus()
                }}
                className={cx(
                  'inline-flex min-h-11 items-center rounded-full border-[1.5px] px-[18px] text-[15px] font-semibold transition-colors duration-300',
                  on ? 'border-ink bg-ink text-paper' : 'border-line bg-transparent text-ink hover:border-ink',
                )}
              >
                {lang === 'hi' ? l.hi : l.en}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-3 p-0 text-[14px] font-semibold text-ink-2">{t('auth.signup.s3.yourPost')}</legend>
        <div
          key={level.id}
          role="radiogroup"
          aria-label={t('auth.signup.s3.yourPost')}
          className="grid gap-3"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))' }}
        >
          {level.roles.map((r, i) => {
            const on = r.id === form.role
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => update({ role: r.id })}
                onKeyDown={(e) => onRoleKey(e, i)}
                className={cx(
                  'auth-role auth-rise relative flex min-h-24 flex-col gap-1 rounded-[20px] border-[1.5px] px-[18px] py-4 text-left text-ink',
                  on ? 'border-saffron bg-card' : 'border-line bg-transparent hover:border-ink',
                )}
                style={{ '--rise-delay': `${i * 40}ms` }}
              >
                <span className="hd pr-7 text-[24px] leading-none">{lang === 'hi' ? r.hi : r.tr}</span>
                <span className="text-[14px] text-muted">{lang === 'hi' ? r.tr : meaningOf(level, r)}</span>
                <span
                  aria-hidden="true"
                  className={cx(
                    'absolute top-3.5 right-3.5 grid size-6 place-items-center rounded-full border-[1.5px] text-ink transition-colors',
                    on ? 'border-saffron bg-saffron' : 'border-dark-muted',
                  )}
                >
                  <Icons.Check size={12} strokeWidth={3.4} style={{ opacity: on ? 1 : 0 }} />
                </span>
              </button>
            )
          })}
        </div>
      </fieldset>

      {isMorcha && (
        <Field label={t('auth.signup.s3.morchaPost')} className="max-w-[360px]">
          {(id) => (
            <Select id={id} value={form.morchaPost} onChange={(e) => update({ morchaPost: e.target.value })}>
              {MORCHA_POSTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {lang === 'hi' ? p.hi : `${p.tr} · ${p.en}`}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      <div className="flex flex-col gap-3 rounded-[20px] bg-saffron-tint px-5 py-[18px]">
        <strong className="text-[16px]">{t('auth.signup.s3.setOnce')}</strong>
        <span className="bd text-[15px] text-ink-2">{t('auth.signup.s3.setOnceBody')}</span>
        <Checkbox checked={form.confirmed} onChange={(confirmed) => update({ confirmed })} className="font-semibold" required>
          {t('auth.signup.s3.confirm')}
        </Checkbox>
      </div>

      <RollButton type="submit" full disabled={!form.confirmed}>
        {t('common.continue')}
      </RollButton>
    </form>
  )
}
