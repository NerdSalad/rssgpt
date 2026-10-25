import { useTranslation } from 'react-i18next'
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
              'inline-flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] border-ink px-4 text-[14px] transition-colors duration-300',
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
