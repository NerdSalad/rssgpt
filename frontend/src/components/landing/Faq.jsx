import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icons, cx } from '../sb'

/** (05) FAQ accordion (M12): one open at a time. */
export default function Faq() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(0)
  const items = t('landing.faq.items')

  return (
    <section id="faq" className="flex scroll-mt-20 flex-wrap gap-10 px-4 pb-[clamp(64px,9vw,140px)] sm:px-[clamp(16px,4vw,48px)]">
      <div className="flex flex-[1_1_360px] flex-col gap-4">
        <h2 className="hd lp-h2 text-[clamp(56px,8vw,128px)]">
          {t('landing.faq.h1')}
          <br />
          {t('landing.faq.h2')}
        </h2>
        <span className="font-mono text-[14px] text-muted">{t('landing.faq.label')}</span>
      </div>

      <div className="flex min-w-0 flex-[2_1_560px] flex-col border-t-[1.5px] border-ink">
        {items.map((f, i) => {
          const isOpen = open === i
          const btnId = `faq-q-${i}`
          const panelId = `faq-a-${i}`
          return (
            <div key={i} className="border-b-[1.5px] border-ink">
              <h3>
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  className="lp-faq-q-btn hd lp-faq-q flex w-full items-center justify-between gap-5 bg-transparent py-[26px] text-left text-[26px] sm:text-[32px]"
                >
                  {f.q}
                  <span
                    aria-hidden="true"
                    className={cx('lp-plus grid size-12 flex-none place-items-center rounded-full', isOpen ? 'rotate-45 bg-saffron text-ink' : 'bg-ink text-dark-text')}
                  >
                    <Icons.Plus size={20} strokeWidth={2.4} />
                  </span>
                </button>
              </h3>
              <div id={panelId} role="region" aria-labelledby={btnId} className={cx('lp-faq-panel', isOpen && 'is-open')}>
                <div>
                  <p className="bd m-0 mb-7 max-w-[640px] text-[18px] text-ink-2">{f.a}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
