import { useTranslation } from 'react-i18next'
import { Info } from './Icons'
import { cx } from './util'

/**
 * The independence disclaimer ("not run by or affiliated with RSS or BJP").
 * Shown in every footer and on login/signup, so it is never fine print:
 * full-contrast text with an info icon. `dark` for ink backgrounds.
 */
export default function Disclaimer({ dark = false, className }) {
  const { t } = useTranslation()
  return (
    <p role="note" className={cx('m-0 flex items-start gap-2 font-body text-[14px] leading-[1.6] font-medium', dark ? 'text-dark-text' : 'text-ink-2', className)}>
      <Info size={17} className={cx('mt-[2px] shrink-0', dark ? 'text-[#F07A1A]' : 'text-saffron-deep')} />
      <span>{t('common.disclaimer')}</span>
    </p>
  )
}
