import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import PreferencesForm from '../components/app/PreferencesForm.jsx'
import './app.css'

/**
 * Right after sign-up: the preference questions, before the first post.
 * Defaults are preselected, so "save" alone is enough to go on. `?next=` is
 * where /write was headed (a shared voice or issue link), kept to /write.
 */
export default function Welcome() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || ''
  const dest = /^\/write(\?|$)/.test(next) ? next : '/write'

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-10">
      <div className="flex flex-col gap-3">
        <span className="mono-label text-saffron-deep">{t('app.welcome.eyebrow')}</span>
        <h1 className="hd m-0 text-[48px] sm:text-[64px]">{t('app.welcome.title')}</h1>
        <p className="bd m-0 max-w-2xl text-[18px] text-ink-2">{t('app.welcome.sub')}</p>
      </div>
      <PreferencesForm intro={false} submitLabel={t('app.welcome.save')} onSaved={() => navigate(dest, { replace: true })} />
    </div>
  )
}
