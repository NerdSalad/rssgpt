import { useTranslation } from 'react-i18next'
import { ScrollFill } from '../sb'

/** (01) What it is: four lines that fill from faint to full on scroll (M8). */
export default function Statement() {
  const { t } = useTranslation()
  return (
    <section className="flex flex-wrap gap-10 px-4 py-[clamp(64px,9vw,140px)] sm:px-[clamp(16px,4vw,48px)]">
      <span className="flex-[0_1_220px] font-mono text-[14px] text-muted">{t('landing.what.label')}</span>
      <ScrollFill
        className="hd lp-statement m-0 flex flex-[1_1_640px] flex-col text-[clamp(34px,4.6vw,72px)]"
        lines={['l1', 'l2', 'l3', 'l4'].map((k) => t(`landing.what.${k}`))}
      />
    </section>
  )
}
