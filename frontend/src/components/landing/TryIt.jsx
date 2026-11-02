import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PLATFORMS, Pill, PillGroup, PostCard } from '../sb'

/**
 * (03) Live preview. The demo's language IS the page language: the toggle
 * here calls i18n.changeLanguage, so either toggle switches both.
 */
export default function TryIt() {
  const { t, i18n } = useTranslation()
  const [platform, setPlatform] = useState(PLATFORMS[0])
  const lang = i18n.language === 'en' ? 'en' : 'hi'
  const k = (key) => t(`landing.try.${key}`)

  return (
    <section
      id="try"
      aria-labelledby="try-title"
      className="lp-demo mx-2 flex scroll-mt-20 flex-col gap-10 bg-ink px-4 py-[clamp(40px,6vw,96px)] text-dark-text sm:mx-[clamp(8px,2vw,24px)] sm:px-[clamp(16px,4vw,64px)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 id="try-title" className="hd lp-h2 text-[clamp(56px,8vw,128px)]">
          {k('title')}
          <span className="text-saffron">{k('dot')}</span>
        </h2>
        <span className="font-mono text-[14px] text-dark-muted">{k('label')}</span>
      </div>

      <div className="flex flex-wrap items-start gap-10">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-7">
          <div className="flex flex-col gap-3">
            <span id="try-platform" className="font-semibold text-dark-muted">{k('platform')}</span>
            <div role="group" aria-labelledby="try-platform" className="flex flex-wrap gap-2.5">
              {PLATFORMS.map((p) => (
                <Pill key={p} tone="dark" size="md" selected={platform === p} onClick={() => setPlatform(p)}>
                  {t(`common.platforms.${p}`)}
                </Pill>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <span className="font-semibold text-dark-muted">{k('language')}</span>
            <PillGroup
              label={k('language')}
              tone="dark"
              size="md"
              className="self-start"
              value={lang}
              onChange={(v) => i18n.changeLanguage(v)}
              options={[
                { value: 'en', label: <span lang="en">English</span> },
                { value: 'hi', label: <span lang="hi">हिंदी</span> },
              ]}
            />
          </div>

          <div className="flex flex-col gap-3">
            <span className="font-semibold text-dark-muted">{k('story')}</span>
            <div className="flex flex-col gap-1.5 rounded-[20px] border-[1.5px] border-[#4A443B] px-5 py-[18px]">
              <span className="font-mono text-[13px] text-saffron">{k('time')}</span>
              <span className="font-serif text-[17px] leading-[1.5] sm:text-[18px]">{k('headline')}</span>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-[1.2_1_420px] justify-center">
          <PostCard
            className="w-full max-w-[520px] shadow-[0_30px_70px_rgba(0,0,0,.4)]"
            platform={platform}
            handle={t(`landing.try.where.${platform}`)}
            text={platform === 'x' ? k('short') : k('long')}
            tags={t('landing.try.tags')}
            sources={[{ label: k('source') }, { label: k('report') }]}
            caret
            header={
              <span className="rounded-full bg-ink px-3 py-1 text-[13px] font-semibold text-dark-text">
                {t(`common.platforms.${platform}`)}
              </span>
            }
          />
        </div>
      </div>
    </section>
  )
}
