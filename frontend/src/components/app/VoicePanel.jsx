import { useTranslation } from 'react-i18next'
import { cx, Icons, PillGroup, PlatformLogo, PLATFORMS } from '../sb'

// Each mark in its own colour; X's follows the text, so it shows on the dark selected pill too.
const LOGO_COLOUR = { whatsapp: '#25D366', facebook: '#1877F2', reddit: '#FF4500' }

export const TONES = ['informative', 'inspiring', 'assertive', 'conversational']

function Legend({ children }) {
  return <legend className="mb-3 p-0 text-[16px] font-semibold text-ink-2">{children}</legend>
}

/** Platform pills. Scrolls sideways on phones. */
export function PlatformPicker({ value, onChange, scroll = false }) {
  const { t } = useTranslation()
  return (
    <div
      role="radiogroup"
      aria-label={t('app.write.platform')}
      // Phones: a 2 x 2 grid, so all four show and none sits alone on a row.
      className={cx('gap-2', scroll ? 'app-noscroll -mx-4 flex overflow-x-auto px-4' : 'grid grid-cols-2 sm:flex sm:flex-wrap')}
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
              'inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full border-[1.5px] px-5 text-[16px] transition-colors duration-300',
              on ? 'border-saffron bg-saffron-tint font-bold text-ink shadow-[0_0_0_3px_var(--color-saffron-tint)]' : 'border-line bg-transparent font-medium text-ink-2 hover:border-ink',
            )}
          >
            <span className="shrink-0" style={{ color: LOGO_COLOUR[p] }}><PlatformLogo platform={p} size={18} /></span>
            {t(`common.platforms.${p}`)}
            {/* Picked, not pressed: a tick says which one the narrative is written for. */}
            {on && <Icons.Check size={17} className="shrink-0 text-saffron-deep" />}
          </button>
        )
      })}
    </div>
  )
}

/** Tone chips and post language. Platform and the role voice are rendered separately. */
export function VoiceOptions({ tone, onTone, language, onLanguage }) {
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
                  'min-h-11 rounded-full border px-4 text-[16px] transition-colors duration-300',
                  on ? 'border-saffron bg-saffron font-semibold text-ink' : 'border-line bg-transparent font-medium text-ink-2 hover:border-ink',
                )}
              >
                {t(`app.write.tones.${k}`)}
              </button>
            )
          })}
        </div>
      </fieldset>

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
            { value: 'hi', label: <span lang="hi" className="text-[19px]">हिंदी</span> },
          ]}
        />
      </fieldset>
    </>
  )
}
