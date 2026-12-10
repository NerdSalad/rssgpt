// What the writer will get, drawn live as they fill the form: the real cards (the app's own canvas
// code, with their photo and name) in a chat, or in a mail on the email channel.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { bjpCardOptions } from '../../data/bjpLeaders'
import { cx } from '../sb'
import { previewCards, timesText } from './format'

const KICKER = { bjp: 'आज की ख़बर', congress: 'कांग्रेस का दावा', samajwadi: 'सपा का दावा' }

/** One real card, drawn on a canvas and shown small. */
export function MiniCard({ headline, tenant = 'bjp', look, layout, author, role, photo, slide = false, slideBody = '' }) {
  const ref = useRef(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    const id = setTimeout(async () => {
      const canvas = ref.current
      if (!canvas) return
      const opposition = tenant === 'congress' || tenant === 'samajwadi'
      const base = { party: 'bjp', look, author, role, format: 'portrait', scale: 0.5, hashtags: [], card: { kicker: KICKER[tenant] || '' } }
      try {
        if (slide) {
          const { drawDetailPage } = await import('../../utils/detailImage.js')
          await drawDetailPage(canvas, { ...base, headline, body: slideBody, maxPages: 1, against: opposition ? tenant : '' }, 0)
        } else {
          const { drawPostImage } = await import('../../utils/postImage.js')
          await drawPostImage(canvas, {
            ...base, headline, body: '', photo, placeholder: !photo,
            ...(opposition ? { template: 'attack', look: 'light', against: tenant } : bjpCardOptions(layout, look)),
          })
        }
        if (alive) setReady(true)
      } catch {
        // A card that cannot be drawn here leaves its frame; the real one is drawn on the server.
      }
    }, 120)
    return () => {
      alive = false
      clearTimeout(id)
    }
  }, [headline, tenant, look, layout, author, role, photo, slide, slideBody])
  return (
    <span className="relative block aspect-[4/5] w-full overflow-hidden rounded-[10px] bg-paper-2">
      <canvas ref={ref} aria-hidden="true" className={cx('block h-full w-full transition-opacity duration-500', ready ? 'opacity-100' : 'opacity-0')} />
    </span>
  )
}

export default function Preview({ form, author, role, photo, compact = false }) {
  const { t, i18n } = useTranslation()
  // The cards are Hindi, as they are sent; the caption is in the language the form chose.
  const hi = i18n.getFixedT('hi')
  const capT = i18n.getFixedT(form.caption_lang === 'en' ? 'en' : 'hi')
  const mailOnly = form.channels.length === 1 && form.channels[0] === 'email'
  const ch = form.channels.map((c) => t(c === 'whatsapp' ? 'scheduler.form.wa' : 'scheduler.form.mail')).join(' + ')
  const cards = previewCards(form, hi)
  const ex = form.extras || {}
  return (
    <div className="sched-pop rounded-[28px] bg-ink p-2.5" key={`${form.plan}-${mailOnly}`}>
      <div className={cx('overflow-hidden rounded-[20px]', mailOnly ? 'bg-white' : 'bg-[#E9DFCF]')}>
        <div className={cx('flex items-center gap-2.5 px-3.5 py-3', mailOnly ? 'border-b border-line bg-paper text-ink' : 'bg-[#2B251E] text-paper')}>
          <span className="grid size-9 place-items-center rounded-full bg-saffron">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 34 30"><path d="M17 4v18" stroke="#15120E" strokeWidth="3" /><path d="M17 4l11 4-11 4z" fill="#15120E" /></svg>
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <b className="truncate text-[16px]">{mailOnly ? t('scheduler.form.pvMailSubject') : t('scheduler.form.pvFrom')}</b>
            <span className="truncate text-[12px] opacity-80">{t('scheduler.form.pvWhen', { ch, when: timesText(form.times, t) })}</span>
          </span>
        </div>
        <div className={cx('flex flex-col gap-2.5 p-3.5', compact ? 'min-h-0' : 'min-h-[360px]')}>
          {ex.slide && (
            <p className="m-0 flex items-start gap-2 self-stretch rounded-xl bg-white/70 px-3 py-2 text-[13px] leading-[1.45] text-ink-2">
              <span aria-hidden="true" className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full bg-saffron text-[11px] font-bold text-white">+</span>
              {t('scheduler.form.pvSlideNote')}
            </p>
          )}
          {cards.map((c, i) => (
            <div key={`${c.headline}-${i}-${c.slide ? 's' : 'c'}`} className={cx('self-start rounded-[14px] bg-white p-1.5 shadow-[0_1px_1px_rgba(0,0,0,.15)]', mailOnly ? 'w-[62%]' : 'w-[78%]')}>
              <MiniCard
                headline={c.slide ? hi('scheduler.form.pvSlide') : c.headline}
                tenant={c.tenant}
                look={form.card.look}
                layout={form.card.layout}
                author={author}
                role={role}
                photo={photo}
                slide={c.slide}
                slideBody={hi('scheduler.form.pvSlideBody')}
              />
              {c.caption && (ex.caption || ex.hashtags) && (
                <p className="m-1 mt-1.5 text-[13px] leading-[1.45] text-ink">
                  {ex.caption ? capT('scheduler.form.pvCaption') : c.headline} {ex.hashtags && <span className="text-[#1A5FB4]">{capT('scheduler.form.pvTags')}</span>}
                </p>
              )}
            </div>
          ))}
          {form.plan === 'sampoorn' && (
            <span className="self-center rounded-full bg-ink/10 px-3 py-1 text-[13px] font-semibold text-ink-2">{t('scheduler.form.pvMore')}</span>
          )}
        </div>
      </div>
    </div>
  )
}
