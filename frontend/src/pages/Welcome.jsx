import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { homePath } from '../components/app/audience.js'
import * as api from '../api'
import { useLoader } from '../components/sb'
import PreferencesForm from '../components/app/PreferencesForm.jsx'
import './app.css'

/**
 * Right after sign-up: the preference questions, before the first post.
 * Defaults are preselected, so "save" alone is enough to go on. `?next=` is
 * where /write was headed (a shared voice or issue link), kept to /write.
 */
export default function Welcome() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const loader = useLoader()
  const [params] = useSearchParams()
  const next = params.get('next') || ''
  const dest = /^\/write(\?|$)/.test(next) ? next : homePath()

  // A short "let's begin" curtain while the feed loads, then /write from its
  // top: the questions page was scrolled to its end, and the feed must not
  // open there.
  const begin = async () => {
    try {
      await loader.run({ variant: 'ready' }, () => api.warmStories({ lang: i18n.language }))
    } catch {
      // The curtain has lifted and said so; go on to /write regardless.
    }
    window.scrollTo(0, 0)
    navigate(dest, { replace: true })
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-10">
      <div className="flex flex-col gap-3">
        <span className="mono-label text-saffron-deep">{t('app.welcome.eyebrow')}</span>
        <h1 className="hd m-0 text-[48px] sm:text-[64px]">{t('app.welcome.title')}</h1>
        <p className="bd m-0 max-w-2xl text-[18px] text-ink-2">{t('app.welcome.sub')}</p>
      </div>
      <PreferencesForm intro={false} buttonOnTop submitLabel={t('app.welcome.save')} onSaved={begin} />
    </div>
  )
}
