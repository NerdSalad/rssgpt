import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, prefersReducedMotion } from '../sb'

const CHIP = 'rounded-full px-5 py-2.5 whitespace-nowrap'

function StepCard({ n, title, body, skin, children }) {
  const s = {
    cream: { card: 'bg-card border border-line text-ink', num: 'text-saffron', body: 'text-ink-2' },
    ink: { card: 'bg-ink text-dark-text', num: 'text-saffron', body: 'text-dark-muted' },
    saffron: { card: 'bg-saffron text-ink', num: 'text-ink', body: 'text-ink' },
  }[skin]
  return (
    <div className={cx('lp-stack-card flex min-h-[380px] flex-wrap items-center gap-8 rounded-[28px] p-[clamp(24px,4vw,48px)]', s.card)}>
      <div className="flex flex-[1_1_360px] flex-col gap-4">
        <span aria-hidden="true" className={cx('font-display text-[88px] leading-[.8] font-bold sm:text-[120px]', s.num)}>{n}</span>
        <h3 className="hd lp-step-title text-[40px] sm:text-[48px]">{title}</h3>
        <p className={cx('bd m-0 max-w-[520px] text-[19px] leading-[1.65] sm:text-[21px]', s.body)}>{body}</p>
      </div>
      {/* Illustration of the point: decorative. */}
      <div aria-hidden="true" className="flex min-w-0 flex-[1_1_360px] flex-col gap-2.5">
        {children}
      </div>
    </div>
  )
}

/**
 * The highlighted item moves on by itself every `ms`, while the card is on
 * screen and the tab is visible. Under reduced motion it stays at `start`.
 */
function useCycle(count, start, ms) {
  const ref = useRef(null)
  const [on, setOn] = useState(start)
  useEffect(() => {
    if (prefersReducedMotion() || !ref.current) return
    let visible = false
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.3 })
    io.observe(ref.current)
    const id = setInterval(() => {
      if (visible && !document.hidden) setOn((i) => (i + 1) % count)
    }, ms)
    return () => {
      clearInterval(id)
      io.disconnect()
    }
  }, [count, ms])
  return [ref, on]
}

// Rows in the style of the old story list: a short mono label, then the line.
// On a dark card the picked row is saffron, since an ink row would vanish.
// The pick moves down the rows every couple of seconds.
function Rows({ rows, on: start, dark = false, ms = 2400 }) {
  const [ref, on] = useCycle(rows.length, start, ms)
  const picked = dark ? 'translate-x-4 bg-saffron text-ink' : 'translate-x-4 bg-ink text-dark-text'
  return (
    <div ref={ref} className="flex flex-col gap-2.5">
      {rows.map(([label, text], i) => (
        <div
          key={label + i}
          className={cx('lp-story lp-cycle flex items-center gap-3.5 rounded-2xl px-[18px] py-4', i === on ? picked : 'bg-paper text-ink')}
        >
          {/* Years stay in mono; a Hindi word (धर्म, रामायण) gets a Devanagari face at a size that reads. */}
          <span
            className={cx(
              'lp-cycle shrink-0',
              /^[\d\s]+$/.test(label) ? 'font-mono text-[14px]' : 'font-serif text-[18px] leading-tight font-bold sm:text-[19px]',
              i === on ? (dark ? 'text-ink' : 'text-saffron') : /^[\d\s]+$/.test(label) ? 'text-muted' : 'text-saffron-deep',
            )}
          >
            {label}
          </span>
          <span className="font-serif text-[15px] sm:text-[16px]">{text}</span>
        </div>
      ))}
    </div>
  )
}

/** Card 05's three promises; the filled one moves along like the rows. */
function Pills({ items }) {
  const [ref, on] = useCycle(items.length, 0, 2200)
  return (
    <div ref={ref} className="flex flex-row flex-wrap gap-3">
      {items.map((label, i) => (
        <span
          key={label}
          className={cx(
            'lp-cycle inline-flex min-h-14 items-center rounded-full border-[1.5px] border-ink px-7 text-[18px]',
            i === on ? 'bg-ink font-bold text-dark-text' : 'bg-transparent font-semibold text-ink',
          )}
        >
          {label}
        </span>
      ))}
    </div>
  )
}

/**
 * Why RSS-GPT: the threats algorithms pose to Bharat's civilisational memory
 * (a new invasion, invisibility, flattened meaning, foreign judgment), then
 * RSS-GPT as the answer. Same sticky card stack as before.
 */
export default function HowItWorks() {
  const { t } = useTranslation()
  const k = (key) => t(`landing.how.${key}`)

  return (
    <section id="how" className="flex scroll-mt-20 flex-col gap-7 px-4 pb-[clamp(64px,8vw,120px)] sm:px-[clamp(16px,4vw,48px)]">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 className="hd lp-h2 text-[clamp(56px,8vw,128px)]">
          {k('h1')}
          <br />
          {k('h2')}
        </h2>
        <span className="font-mono text-[14px] text-muted">{k('label')}</span>
      </div>

      <div className="flex flex-col gap-6">
        <StepCard n="01" title={k('s1Title')} body={k('s1Body')} skin="cream">
          <Rows on={2} rows={[['1193', k('era1')], ['1835', k('era2')], ['2026', k('era3')]]} />
        </StepCard>

        <StepCard n="02" title={k('s2Title')} body={k('s2Body')} skin="ink">
          <div className="flex flex-row flex-wrap gap-2.5">
            <span className={cx(CHIP, 'bg-paper font-semibold text-ink')}>{k('on1')}</span>
            {['off1', 'off2', 'off3', 'off4'].map((key) => (
              <span key={key} className={cx(CHIP, 'border-[1.5px] border-dashed border-[#4A443B] text-dark-muted')}>{k(key)}</span>
            ))}
          </div>
        </StepCard>

        <StepCard n="03" title={k('s3Title')} body={k('s3Body')} skin="cream">
          <Rows on={0} ms={2600} rows={[[k('w1'), k('w1x')], [k('w2'), k('w2x')], [k('w3'), k('w3x')]]} />
        </StepCard>

        <StepCard n="04" title={k('s4Title')} body={k('s4Body')} skin="ink">
          <Rows on={0} dark ms={2800} rows={[[k('j1'), k('j1x')], [k('j2'), k('j2x')], [k('j3'), k('j3x')]]} />
        </StepCard>

        <StepCard n="05" title={k('s5Title')} body={k('s5Body')} skin="saffron">
          <Pills items={[k('fix1'), k('fix2'), k('fix3')]} />
        </StepCard>
      </div>
    </section>
  )
}
