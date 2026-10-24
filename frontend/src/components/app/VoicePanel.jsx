import { useTranslation } from 'react-i18next'
import { LEADER_GROUPS } from '../../data/leaders'
import { cx, PillGroup, PLATFORMS } from '../sb'

export const TONES = ['informative', 'inspiring', 'assertive', 'conversational']

function Legend({ children }) {
  return <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{children}</legend>
}

/** Platform pills. Scrolls sideways on phones. */
export function PlatformPicker({ value, onChange, scroll = false }) {
  const { t } = useTranslation()
  return (
    <div
      role="radiogroup"
      aria-label={t('app.write.platform')}
      className={cx('flex gap-2', scroll ? 'app-noscroll -mx-4 overflow-x-auto px-4' : 'flex-wrap')}
    >
      {PLATFORMS.map((p) => {
        const on = value === p
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p)}
            className={cx(
              'inline-flex min-h-10 shrink-0 items-center rounded-full border-[1.5px] border-ink px-4 text-[14px] transition-colors duration-300',
              on ? 'bg-ink font-semibold text-paper' : 'bg-transparent font-medium text-ink hover:bg-paper-2',
            )}
          >
            {t(`common.platforms.${p}`)}
          </button>
        )
      })}
    </div>
  )
}

function Portrait({ leader, size = 56 }) {
  return (
    <span aria-hidden="true" className="relative block shrink-0 overflow-hidden rounded-full bg-paper-2" style={{ width: size, height: size }}>
      <img
        src={leader.img}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className="absolute bottom-0 left-1/2 h-[96%] w-auto max-w-none -translate-x-1/2 object-contain object-bottom"
      />
    </span>
  )
}

/**
 * Voice picker: three categories; the open one shows its leaders as a small
 * avatar grid. `voice` is a leader slug or null (the user's own voice).
 */
export function VoicePicker({ voice, onVoice, group, onGroup }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const open = LEADER_GROUPS.find((g) => g.id === group)
  return (
    <fieldset className="m-0 border-0 p-0">
      <Legend>{t('app.write.styleOf')}</Legend>
      <div className="grid grid-cols-3 gap-2">
        {LEADER_GROUPS.map((g) => {
          const on = g.id === group
          const hasPick = g.leaders.some((l) => l.slug === voice)
          return (
            <button
              key={g.id}
              type="button"
              aria-expanded={on}
              onClick={() => onGroup(on ? null : g.id)}
              className={cx(
                'app-lift flex flex-col items-center gap-2 rounded-[20px] border-[1.5px] px-2 py-3.5 text-center text-[13px] leading-[1.3]',
                on ? 'border-ink bg-saffron-tint font-semibold' : hasPick ? 'border-saffron bg-transparent font-semibold' : 'border-line bg-transparent font-medium',
              )}
            >
              <Portrait leader={g.leaders[g.id === 'ministerial' ? 0 : g.leaders.length - 1]} />
              {g.title[lang] || g.title.en}
            </button>
          )
        })}
      </div>

      {open && (
        <div role="radiogroup" aria-label={open.title[lang] || open.title.en} className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
          {open.leaders.map((l, i) => {
            const on = voice === l.slug
            return (
              <button
                key={l.slug}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onVoice(on ? null : l.slug)}
                className={cx(
                  'sb-type flex flex-col items-center gap-1.5 rounded-2xl border-[1.5px] px-1.5 py-2.5 text-center text-[12px] leading-tight',
                  on ? 'border-ink bg-ink text-paper' : 'border-line bg-card text-ink hover:border-ink',
                )}
                style={{ '--ty-delay': `${i * 40}ms` }}
              >
                <Portrait leader={l} size={48} />
                <span className="font-semibold">{lang === 'hi' ? l.hi : l.name}</span>
              </button>
            )
          })}
        </div>
      )}

      <button
        type="button"
        aria-pressed={!voice}
        onClick={() => onVoice(null)}
        className={cx(
          'mt-2 min-h-10 rounded-full px-4 text-[14px] underline-offset-4',
          !voice ? 'font-semibold text-ink' : 'text-saffron-deep underline',
        )}
      >
        {t('app.write.noVoice')}
      </button>
    </fieldset>
  )
}

/** Tone chips, voice picker and post language. Platform is rendered separately. */
export function VoiceOptions({ tone, onTone, voice, onVoice, group, onGroup, language, onLanguage }) {
  const { t } = useTranslation()
  return (
    <>
      <fieldset className="m-0 border-0 p-0">
        <Legend>{t('app.write.tone')}</Legend>
        <div role="radiogroup" aria-label={t('app.write.tone')} className="flex flex-wrap gap-2">
          {TONES.map((k) => {
            const on = tone === k
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onTone(k)}
                className={cx(
                  'min-h-[38px] rounded-full border px-3.5 text-[14px] transition-colors duration-300',
                  on ? 'border-saffron bg-saffron font-semibold text-ink' : 'border-line bg-transparent font-medium text-ink-2 hover:border-ink',
                )}
              >
                {t(`app.write.tones.${k}`)}
              </button>
            )
          })}
        </div>
      </fieldset>

      <VoicePicker voice={voice} onVoice={onVoice} group={group} onGroup={onGroup} />

      <fieldset className="m-0 border-0 p-0">
        <Legend>{t('app.write.language')}</Legend>
        <PillGroup
          label={t('app.write.language')}
          value={language}
          onChange={onLanguage}
          size="md"
          className="flex w-full [&>button]:flex-1"
          options={[
            { value: 'en', label: <span lang="en">English</span> },
            { value: 'hi', label: <span lang="hi" className="text-[17px]">हिंदी</span> },
          ]}
        />
      </fieldset>
    </>
  )
}
