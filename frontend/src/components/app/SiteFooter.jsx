import { useTranslation } from 'react-i18next'
import { cx } from '../sb'

/** Thin disclaimer footer used on app and simple pages. */
export default function SiteFooter({ className }) {
  const { t } = useTranslation()
  return (
    <footer className={cx('flex flex-wrap justify-between gap-4 border-t border-line px-4 py-5 text-[13px] text-muted sm:px-10', className)}>
      <span>{t('common.disclaimer')}</span>
      <span>{t('app.credit')}</span>
    </footer>
  )
}
