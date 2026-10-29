import { useTranslation } from 'react-i18next'
import { cx } from '../sb'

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
        <p className={cx('bd m-0 max-w-[460px]', s.body)}>{body}</p>
      </div>
      {/* Illustration of the point: decorative. */}
      <div aria-hidden="true" className="flex min-w-0 flex-[1_1_360px] flex-col gap-2.5">
        {children}
      </div>
    </div>
  )
}

// Rows in the style of the old story list: a short mono label, then the line.
// On a dark card the picked row is saffron, since an ink row would vanish.
function Rows({ rows, on, dark = false }) {
  const picked = dark ? 'translate-x-4 bg-saffron text-ink' : 'translate-x-4 bg-ink text-dark-text'
  return rows.map(([label, text], i) => (
    <div
      key={label + i}
      className={cx('lp-story flex items-center gap-3.5 rounded-2xl px-[18px] py-4', i === on ? picked : 'bg-paper text-ink')}
    >
      <span className={cx('shrink-0 font-mono text-[13px]', i === on ? (dark ? 'text-ink' : 'text-saffron') : 'text-muted')}>{label}</span>
      <span className="font-serif text-[15px] sm:text-[16px]">{text}</span>
    </div>
  ))
}

/**
 * Why RSS-GPT: the danger AI poses to how Bharat's history and sanskriti are
 * told, then RSS-GPT as the answer. Same sticky card stack as before.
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
          <Rows on={1} rows={[['Q', k('q1')], ['Q', k('q2')], ['Q', k('q3')]]} />
        </StepCard>

        <StepCard n="02" title={k('s2Title')} body={k('s2Body')} skin="ink">
          <div className="flex flex-row flex-wrap gap-2.5">
            <span className={cx(CHIP, 'bg-paper font-semibold text-ink')}>{k('srcEnglish')}</span>
            <span className={cx(CHIP, 'bg-paper font-semibold text-ink')}>{k('srcForeign')}</span>
            <span className={cx(CHIP, 'bg-paper font-semibold text-ink')}>{k('srcColonial')}</span>
            {['हिंदी', 'संस्कृतम्', 'தமிழ்', 'मराठी', 'বাংলা'].map((l) => (
              <span key={l} className={cx(CHIP, 'border-[1.5px] border-[#4A443B] text-dark-muted')}>{l}</span>
            ))}
          </div>
        </StepCard>

        <StepCard n="03" title={k('s3Title')} body={k('s3Body')} skin="cream">
          <Rows on={0} rows={[[k('gapMissing'), k('gap1')], [k('gapThin'), k('gap2')], [k('gapMisread'), k('gap3')]]} />
        </StepCard>

        <StepCard n="04" title={k('s4Title')} body={k('s4Body')} skin="ink">
          <Rows on={2} dark rows={[['2026', k('rep1')], ['2027', k('rep2')], ['2030', k('rep3')]]} />
        </StepCard>

        <StepCard n="05" title={k('s5Title')} body={k('s5Body')} skin="saffron">
          <div className="flex flex-row flex-wrap gap-3">
            <span className="inline-flex min-h-14 items-center rounded-full bg-ink px-7 text-[18px] font-bold text-dark-text">{k('fix1')}</span>
            <span className="inline-flex min-h-14 items-center rounded-full border-[1.5px] border-ink px-7 text-[18px] font-semibold">{k('fix2')}</span>
            <span className="inline-flex min-h-14 items-center rounded-full border-[1.5px] border-ink px-7 text-[18px] font-semibold">{k('fix3')}</span>
          </div>
        </StepCard>
      </div>
    </section>
  )
}
