import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { LEVELS, MORCHA_POSTS, PARTY } from '../../data/partyRoles'
import { Field, Icons, RollButton, Select, cx } from '../sb'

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

/** Step 4: level → role, morcha post. The role can be changed later in Settings. */
export default function Step3Role({ form, update, onContinue, headingRef }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const level = LEVELS.find((l) => l.id === form.level) || LEVELS[0]
  const isMorcha = level.id === 'morcha'

  const pickLevel = (id) => {
    const next = LEVELS.find((l) => l.id === id)
    update({ level: id, role: next.roles[0].id })
  }

  // A post the person chose themselves (not the one preselected) brings up a floating Continue,
  // as in a phone app, for as long as the Continue button at the foot is out of sight.
  const [picked, setPicked] = useState(false)
  const [footVisible, setFootVisible] = useState(true)
  const footRef = useRef(null)
  useEffect(() => {
    const el = footRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => setFootVisible(e.isIntersecting), { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const pickRole = (id) => {
    setPicked(true)
    update({ role: id })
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
        onContinue()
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

      <Field label={t('auth.signup.s3.level')} className="max-w-[360px]">
        {(id) => (
          <Select id={id} value={level.id} onChange={(e) => pickLevel(e.target.value)}>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {lang === 'hi' ? l.hi : l.en}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-3 p-0 text-[14px] font-semibold text-ink-2">{t('auth.signup.s3.yourPost')}</legend>
        <div
          key={level.id}
          role="radiogroup"
          aria-label={t('auth.signup.s3.yourPost')}
          className="grid grid-cols-2 gap-2.5 min-[560px]:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] min-[560px]:gap-3"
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
                onClick={() => pickRole(r.id)}
                onKeyDown={(e) => onRoleKey(e, i)}
                className={cx(
                  'auth-role auth-rise relative flex min-h-[84px] flex-col gap-0.5 rounded-[16px] border-[1.5px] px-3.5 py-3 text-left text-ink min-[560px]:min-h-24 min-[560px]:gap-1 min-[560px]:rounded-[20px] min-[560px]:px-[18px] min-[560px]:py-4',
                  on ? 'border-saffron bg-card' : 'border-line bg-transparent hover:border-ink',
                )}
                style={{ '--rise-delay': `${i * 40}ms` }}
              >
                <span className="hd pr-6 text-[19px] leading-[1.05] min-[560px]:pr-7 min-[560px]:text-[24px]">{lang === 'hi' ? r.hi : r.tr}</span>
                <span className="text-[12.5px] leading-tight text-muted min-[560px]:text-[14px]">{lang === 'hi' ? r.tr : meaningOf(level, r)}</span>
                <span
                  aria-hidden="true"
                  className={cx(
                    'absolute top-3 right-3 grid size-5 min-[560px]:top-3.5 min-[560px]:right-3.5 min-[560px]:size-6 place-items-center rounded-full border-[1.5px] text-ink transition-colors',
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

      <p className="bd m-0 rounded-[20px] bg-saffron-tint px-5 py-[18px] text-[15px] text-ink-2">{t('auth.signup.s3.changeLater')}</p>

      <div ref={footRef}>
        <RollButton type="submit" full>
          {t('common.continue')}
        </RollButton>
      </div>

      {/* The floating Continue: once a post is chosen and the button at the foot is out of view (narrow screens). */}
      {/* In the body, not here: the step slides in with a transform, which would hold a fixed button inside it. */}
      {picked && !footVisible && createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-5 pb-[max(16px,env(safe-area-inset-bottom))] min-[900px]:hidden">
          <button
            type="button"
            onClick={onContinue}
            className="pointer-events-auto inline-flex min-h-12 w-full max-w-[460px] items-center justify-center rounded-full bg-ink px-6 text-[16px] font-semibold text-paper shadow-[0_10px_28px_rgba(0,0,0,0.3)] transition-colors hover:bg-saffron-deep"
          >
            {t('common.continue')}
          </button>
        </div>,
        document.body,
      )}
    </form>
  )
}
