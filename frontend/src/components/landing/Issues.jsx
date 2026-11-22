import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'
import { ISSUES } from '../../data/issues'
import { Reveal, cx } from '../sb'
import { SKIN } from './skins'

/** "The issues you speak on": each card opens the writer with that topic preselected. */
export default function Issues() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const base = user ? '/write' : '/signup'

  return (
    <section id="issues" className="flex scroll-mt-20 flex-col gap-8 px-4 pt-[clamp(64px,9vw,140px)] pb-[clamp(64px,8vw,120px)] sm:px-[clamp(16px,4vw,48px)]">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 className="hd lp-h2 text-[clamp(56px,8vw,128px)]">
          {t('landing.issues.h1')}
          <br />
          {t('landing.issues.h2')}
        </h2>
        <div className="flex max-w-[420px] flex-col gap-2">
          <span className="font-serif text-[22px] leading-[1.5]">{t('landing.issues.alt')}</span>
          <p className="bd m-0 text-ink-2">{t('landing.issues.body')}</p>
        </div>
      </div>

      <span aria-hidden="true" className="-mb-2 block text-right font-mono text-[13px] text-muted sm:hidden">{t('landing.swipe')} →</span>
      <Reveal stagger className="lp-snap grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-3.5">
        {ISSUES.map((issue) => {
          const s = SKIN[issue.skin]
          const title = t(`issues.${issue.slug}.title`)
          return (
            <div key={issue.slug}>
              <Link
                to={`${base}?issue=${issue.slug}`}
                aria-label={t('landing.issues.open', { title })}
                className={cx('lp-bento flex h-full min-h-[200px] flex-col justify-between gap-[18px] rounded-[24px] border p-[26px] no-underline', s.card)}
              >
                {/* The issue word is Devanagari in both languages (§4.1 item 8). */}
                <span aria-hidden="true" lang="hi" className={cx('lp-bi lp-word font-serif text-[30px] leading-[1.3] font-extrabold sm:text-[34px]', s.word)}>
                  {issue.word}
                </span>
                <span className="flex flex-col gap-1.5">
                  <span className="hd text-[28px] sm:text-[30px]">{title}</span>
                  <span className={cx('lp-muted bd text-[15px]', s.body)}>{t(`landing.issues.items.${issue.slug}`)}</span>
                </span>
              </Link>
            </div>
          )
        })}
      </Reveal>
    </section>
  )
}
