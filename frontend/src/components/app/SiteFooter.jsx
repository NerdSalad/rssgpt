import { useTranslation } from 'react-i18next'
import { cx, Disclaimer } from '../sb'

/** Thin disclaimer footer used on app and simple pages. */
export default function SiteFooter({ className }) {
  const { t } = useTranslation()
  return (
    <footer className={cx('flex flex-wrap items-start justify-between gap-4 border-t border-line px-4 py-5 sm:px-10', className)}>
      <Disclaimer className="max-w-[640px]" />
      <span className="text-[13px] text-muted">{t('app.credit')}</span>
    </footer>
  )
}
