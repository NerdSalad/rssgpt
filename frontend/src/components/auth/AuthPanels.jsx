import { useTranslation } from 'react-i18next'
import { LineReveal, Marquee, ProgressSegments, StepRail, Wordmark } from '../sb'

const MQ = 'JAI SHREE RAM ✦ जय श्री राम ✦ CHARACTER ✦ CULTURE ✦ NATION ✦ भारत माता की जय ✦'

function Strip({ small = false }) {
  return (
    <div className="relative z-[2] border-t-[1.5px] border-ink bg-saffron text-ink">
      <Marquee
        text={MQ}
        duration={30}
        className="py-3"
        itemClassName={`font-display font-bold uppercase leading-[1.2] ${small ? 'text-[26px]' : 'text-[30px]'}`}
      />
    </div>
  )
}

/** Log-in left panel: headline, three tilted floating sample cards, marquee. */
export function LoginPanel() {
  const { t } = useTranslation()
  const lines = t('auth.login.panel')
  return (
    <section
      aria-label="RSS-GPT"
      className="relative flex flex-col overflow-hidden bg-ink text-dark-text min-[900px]:min-h-screen min-[900px]:flex-[55_1_0%] max-[900px]:min-h-[220px]"
    >
      <div className="relative z-[2] flex flex-col gap-5 px-5 pt-8 pb-6 min-[900px]:gap-[22px] min-[900px]:px-14 min-[900px]:pt-14 min-[900px]:pb-0">
        <span className="mono-label text-dark-muted">{t('auth.login.eyebrow')}</span>
        <LineReveal as="h2" lines={lines} className="m-0 text-[56px] min-[900px]:text-[clamp(72px,7.6vw,116px)]" />
        <p className="bd m-0 hidden max-w-[420px] text-[18px] text-dark-muted min-[900px]:block">{t('auth.login.panelSub')}</p>
      </div>

      <div aria-hidden="true" className="relative hidden min-h-[360px] flex-1 min-[900px]:block">
        <div className="sb-tilt absolute top-[70px] left-[7%] w-[270px]" style={{ transform: 'rotate(-7deg)' }}>
          <div className="sb-float flex flex-col gap-2.5 rounded-[18px] bg-card p-[18px] text-ink shadow-[0_24px_50px_rgba(0,0,0,.45)]">
            <div className="flex items-center gap-2.5">
              <span className="size-8 rounded-full bg-saffron" />
              <div className="flex flex-col leading-[1.2]">
                <span className="text-[14px] font-bold">{t('auth.login.card1Name')}</span>
                <span className="font-mono text-[12px] text-muted">X · 231/280</span>
              </div>
            </div>
            <p className="m-0 font-serif text-[14px] leading-[1.6]">
              {t('auth.login.card1Text')} <span className="font-bold text-saffron-deep">{t('auth.login.card1Tag')}</span>
            </p>
          </div>
        </div>
        <div className="sb-tilt absolute top-5 left-[40%] w-[250px]" style={{ transform: 'rotate(5deg)' }}>
          <div className="sb-float b flex flex-col gap-2.5 rounded-[18px] bg-saffron p-[18px] text-ink shadow-[0_24px_50px_rgba(0,0,0,.45)]">
            <span className="font-mono text-[12px] font-semibold tracking-[.08em] uppercase">{t('auth.login.card2Label')}</span>
            <p className="hd m-0 text-[30px] leading-[.95]">{t('auth.login.card2Text')}</p>
          </div>
        </div>
        <div className="sb-tilt absolute top-[150px] right-[6%] w-[240px]" style={{ transform: 'rotate(-3deg)' }}>
          <div className="sb-float c flex flex-col gap-2.5 rounded-[18px] bg-paper-2 p-[18px] text-ink shadow-[0_24px_50px_rgba(0,0,0,.45)]">
            <span className="self-start rounded-full bg-success px-2.5 py-0.5 text-[12px] font-semibold text-card">WhatsApp</span>
            <p className="m-0 font-serif text-[14px] leading-[1.6]">{t('auth.login.card3Text')}</p>
          </div>
        </div>
      </div>

      <div className="hidden min-[900px]:block">
        <Strip />
      </div>
    </section>
  )
}

/** Sign-up left panel: per-step headline, step rail, marquee. Collapses to a header under 900px. */
export function SignupPanel({ step, method }) {
  const { t } = useTranslation()
  const panels = t('auth.signup.panels')
  const lines = step === 2 && method === 'email' ? t('auth.signup.panel2Email') : panels[step - 1]
  return (
    <section
      aria-label={t('auth.signup.stepsLabel')}
      className="flex flex-col overflow-hidden bg-ink text-dark-text min-[900px]:min-h-screen min-[900px]:flex-[40_1_0%]"
    >
      <div className="flex flex-1 flex-col gap-4 px-5 pt-5 pb-5 min-[900px]:gap-10 min-[900px]:px-14 min-[900px]:pt-14 min-[900px]:pb-0">
        <div className="flex flex-col gap-2">
          <Wordmark to="/" size={30} tone="ink" className="text-dark-text" />
          <span className="hidden font-serif text-[15px] leading-[1.6] text-dark-muted min-[900px]:block">{t('brand.tagline')}</span>
        </div>
        <LineReveal
          key={`${step}-${lines.join('|')}`}
          as="p"
          aria-hidden="true"
          lines={lines}
          className="m-0 text-[40px] min-[900px]:text-[clamp(64px,6.6vw,104px)]"
        />
        {step === 4 && (
          <p className="bd m-0 hidden max-w-[420px] text-[17px] text-dark-muted min-[900px]:block">{t('auth.signup.panelSub3')}</p>
        )}
        <StepRail
          className="auth-rail hidden gap-0! border-t border-dark-line min-[900px]:flex"
          steps={t('auth.signup.steps')}
          current={step}
        />
        <ProgressSegments count={5} current={step} tone="dark" className="min-[900px]:hidden" label={t('auth.signup.stepN', { n: step })} />
      </div>
      <div className="mt-10 hidden min-[900px]:block">
        <Strip small />
      </div>
    </section>
  )
}
