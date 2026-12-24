import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/AuthContext.jsx'
import { ISSUES, NARRATIVES } from '../../data/issues'
import { cx } from '../sb'

// A ready post for each issue, drawn once with the app's own card code (public/landing/issues,
// 864 x 1080, and 96 x 120 thumbnails): the visitor sees what they will get before they sign up.
const card = (slug) => `/landing/issues/${slug}.webp`
const thumb = (slug) => `/landing/issues/thumb/${slug}.webp`

/**
 * "Pick an issue, the post is ready": a numbered list of the issues, the chosen one's ready post on a
 * stage (two others floating behind it), what the post comes with and a sample caption, then the
 * opposition's narratives to answer and a slow ribbon of the issue words. Each choice opens the
 * writer with that issue preselected.
 */
export default function Issues() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const base = user ? '/write' : '/signup'
  const [sel, setSel] = useState(0)
  // The stage moves to the next issue every 5 s; a picked issue stays for 12 s, then it moves on again.
  // It waits only while the pointer is on the details card (its button must not change under a click)
  // or someone is moving through it by keyboard.
  const [wait, setWait] = useState({ ms: 5000 })
  const [over, setOver] = useState(false)
  const [keys, setKeys] = useState(false)
  useEffect(() => {
    if (over || keys || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setTimeout(() => {
      setSel((s) => (s + 1) % ISSUES.length)
      setWait({ ms: 5000 })
    }, wait.ms)
    return () => clearTimeout(id)
  }, [wait, over, keys])
  const pick = (k) => { setSel(k); setWait({ ms: 12000 }) }
  const issue = ISSUES[sel]
  const title = t(`issues.${issue.slug}.title`)
  const ghostA = ISSUES[(sel + 3) % ISSUES.length].slug
  const ghostB = ISSUES[(sel + 7) % ISSUES.length].slug
  const words = ISSUES.map((i) => i.word).join('  ✦  ')

  return (
    <section id="issues" aria-labelledby="issues-h" className="iss relative scroll-mt-20 overflow-hidden bg-ink text-dark-text">
      <div aria-hidden="true" className="iss-glow pointer-events-none absolute -top-10 -right-48 size-[900px] rounded-full" />
      <div className="relative flex flex-col gap-10 px-4 pt-[clamp(64px,9vw,112px)] sm:px-[clamp(16px,4vw,48px)]">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <div className="flex flex-col gap-4">
            <span className="flex items-center gap-2.5 text-[16px] font-semibold text-[#F4A574]">
              <span aria-hidden="true" className="h-0.5 w-7 bg-saffron" />
              {t('landing.issues.eyebrow')}
            </span>
            <h2 id="issues-h" className="hd lp-h2 m-0 text-[clamp(56px,8.5vw,128px)]">
              {t('landing.issues.h1')}
              <br />
              <span className="text-saffron">{t('landing.issues.h2')}</span>
            </h2>
          </div>
          <div className="flex max-w-[470px] flex-col gap-4 pb-2">
            <p className="bd m-0 text-[clamp(17px,1.5vw,20px)] leading-[1.6] text-[#E7E0D3]">{t('landing.issues.body')}</p>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {t('landing.issues.chips').map((c) => (
                <li key={c} className="rounded-full bg-[#2B231C] px-3.5 py-1.5 text-[14px] font-semibold text-[#E7E0D3]">{c}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Phone: the ready posts in a swipe row, each with its own button. The row clips what
            rises above it, so its top padding leaves room for the matras. */}
        <ul className="lp-snap -mx-4 flex list-none snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pt-3 pb-2 lg:hidden">
          {ISSUES.map((i) => {
            const name = t(`issues.${i.slug}.title`)
            return (
              <li key={i.slug} className="flex w-[232px] shrink-0 snap-start flex-col gap-2.5">
                <span lang="hi" className="iss-word text-[20px] text-[#F3EEE4]">{i.word}</span>
                <img src={card(i.slug)} alt={t('landing.issues.stageAlt', { title: name })} width="232" height="290" loading="lazy" className="block h-auto w-full rounded-xl shadow-[0_24px_40px_-24px_rgba(0,0,0,.9)]" />
                <Link to={`${base}?issue=${i.slug}`} className="flex min-h-12 items-center justify-center rounded-full bg-saffron px-4 py-2 text-center font-display text-[17px] leading-tight font-bold text-ink no-underline">
                  {t('landing.issues.open', { word: i.word, title: name })} →
                </Link>
              </li>
            )
          })}
        </ul>

        {/* Computer: the list, the stage and what the post comes with. */}
        <div onFocus={(e) => setKeys(e.target.matches(':focus-visible'))} onBlur={() => setKeys(false)} className="hidden grid-cols-[minmax(280px,360px)_minmax(0,1fr)_minmax(320px,384px)] items-start gap-8 lg:grid">
          <div role="radiogroup" aria-label={t('landing.issues.listLabel')} className="flex flex-col gap-1">
            {ISSUES.map((i, k) => {
              const on = k === sel
              return (
                <button
                  key={i.slug}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(k)}
                  className={cx('iss-row flex min-h-14 items-center gap-4 rounded-2xl px-4 py-1.5 text-left', on ? 'bg-saffron text-ink' : 'text-dark-text hover:bg-[#221C16]')}
                >
                  <span className={cx('w-6 font-mono text-[13px] font-semibold', on ? 'text-[#3B2412]' : 'text-[#8F8678]')}>{String(k + 1).padStart(2, '0')}</span>
                  <span className="flex flex-1 flex-col leading-tight">
                    <span lang="hi" className="iss-word text-[24px]">{i.word}</span>
                    <span className={cx('text-[13px]', on ? 'text-[#3B2412]' : 'text-[#8F8678]')}>{t(`issues.${i.slug}.title`)}</span>
                  </span>
                  <span aria-hidden="true" className={cx('text-[20px] transition-opacity', on ? 'opacity-100' : 'opacity-0')}>→</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col items-center">
            <span className="flex items-center gap-2 self-start rounded-full bg-[#2B231C] px-3 py-1.5 text-[13px] font-semibold text-[#F4A574]">
              <span aria-hidden="true" className="size-2 rounded-full bg-success" />
              {t('landing.issues.ready')} · 1080 × 1350
            </span>
            <div className="relative mt-5 aspect-[4/5] w-full max-w-[420px]">
              <img src={card(ghostA)} alt="" aria-hidden="true" className="iss-ghost-l absolute top-[13%] -left-[13%] w-[72%] rounded-xl opacity-45" />
              <img src={card(ghostB)} alt="" aria-hidden="true" className="iss-ghost-r absolute top-[17%] -right-[13%] w-[72%] rounded-xl opacity-45" />
              <img
                key={issue.slug}
                src={card(issue.slug)}
                alt={t('landing.issues.stageAlt', { title })}
                width="864"
                height="1080"
                className="iss-stage absolute inset-0 h-full w-full rounded-2xl shadow-[0_40px_70px_-30px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.08)]"
              />
            </div>
            <div role="group" aria-label={t('landing.issues.thumbs')} className="mt-6 flex flex-wrap justify-center gap-2">
              {ISSUES.map((i, k) => (
                <button
                  key={i.slug}
                  type="button"
                  aria-label={t(`issues.${i.slug}.title`)}
                  aria-pressed={k === sel}
                  onClick={() => pick(k)}
                  className={cx('iss-thumb rounded-md outline-2 outline-offset-2', k === sel ? 'outline-saffron' : 'outline-transparent')}
                >
                  <img src={thumb(i.slug)} alt="" width="40" height="50" loading="lazy" className="block rounded-[5px]" />
                </button>
              ))}
            </div>
          </div>

          <aside onMouseEnter={() => setOver(true)} onMouseLeave={() => setOver(false)} className="flex flex-col gap-4 rounded-[24px] border border-dark-line bg-[#1E1813] p-6">
            <span className="text-[15px] font-semibold text-[#F4A574]">{t('landing.issues.inPost')}</span>
            <h3 className="hd m-0 text-[38px] leading-none">{title}</h3>
            <p className="m-0 text-[16px] leading-[1.55] text-dark-muted">{t(`landing.issues.items.${issue.slug}`)}</p>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {t('landing.issues.gets', { returnObjects: true }).map((g, k) => (
                <li key={k} className="flex items-center gap-2.5 text-[16px]">
                  <span aria-hidden="true" className="grid size-[22px] shrink-0 place-items-center rounded-full bg-saffron text-[13px] font-bold text-ink">✓</span>
                  {k === 0 ? g.replace('{{tpl}}', t(`landing.issues.tpl.${issue.slug}`)) : g}
                </li>
              ))}
            </ul>
            <div className="rounded-2xl bg-paper px-4 py-3.5 text-ink">
              <span className="mb-1 block text-[13px] font-semibold text-muted">{t('landing.issues.captionLabel')}</span>
              <p className="m-0 text-[15px] leading-[1.55]">
                {t(`landing.issues.caption.${issue.slug}`)} <span className="font-semibold text-saffron-deep">{t(`landing.issues.tags.${issue.slug}`)}</span>
              </p>
            </div>
            <Link
              to={`${base}?issue=${issue.slug}`}
              className="iss-cta flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-saffron py-3 pr-3 pl-6 text-center font-display text-[clamp(18px,1.4vw,22px)] leading-tight font-bold text-ink no-underline"
            >
              {t('landing.issues.open', { word: issue.word, title })}
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[18px] text-saffron">→</span>
            </Link>
            {!user && (
              <Link to="/start" className="text-center text-[15px] text-[#F4A574] underline-offset-4 hover:underline">{t('landing.issues.guest')}</Link>
            )}
          </aside>
        </div>

        <div className="flex flex-wrap items-center gap-x-7 gap-y-4 rounded-[24px] border border-dark-line bg-[#1E1813] p-4 sm:gap-7 sm:px-8 sm:py-6">
          <div className="flex min-w-[240px] flex-col gap-0.5">
            <b className="hd text-[26px] leading-tight sm:text-[30px]">{t('landing.issues.oppTitle')}</b>
            <span className="text-[15px] text-dark-muted">{t('landing.issues.oppSub')}</span>
          </div>
          {/* Phone: two to a row, so the seven of them do not fill the screen; the odd one takes the row. */}
          <ul className="m-0 grid w-full list-none grid-cols-2 gap-2 p-0 sm:flex sm:w-auto sm:flex-1 sm:flex-wrap sm:gap-2.5">
            {NARRATIVES.map((n) => {
              const name = t(`issues.${n.slug}.title`)
              return (
                <li key={n.slug} className="max-sm:last:odd:col-span-2">
                  <Link
                    to={`${base}?tab=opposition&issue=${n.slug}`}
                    aria-label={t('landing.issues.oppOpen', { title: name })}
                    className="iss-chip inline-flex h-12 items-center gap-2.5 rounded-full border border-[#5C5346] px-4.5 text-[16px] font-semibold text-dark-text no-underline max-sm:h-full max-sm:min-h-12 max-sm:w-full max-sm:justify-between max-sm:gap-1.5 max-sm:rounded-2xl max-sm:px-3 max-sm:py-2 max-sm:text-[14px] max-sm:leading-snug"
                  >
                    {name} <span aria-hidden="true">→</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <div aria-hidden="true" className="mt-[clamp(48px,6vw,72px)] overflow-hidden border-t border-dark-line py-6 whitespace-nowrap">
        <div lang="hi" className="iss-ribbon iss-word inline-flex text-[clamp(40px,5vw,64px)] text-transparent">
          <span className="pr-10">{words}  ✦</span>
          <span className="pr-10">{words}  ✦</span>
        </div>
      </div>
    </section>
  )
}
