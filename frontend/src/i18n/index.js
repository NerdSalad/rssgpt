import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

// Each file in locales/<lang>/<area>.js default-exports a plain object. Its keys
// are nested under the file name, so `landing.js` → t('landing.hero.l1').
// Areas are split by page so that pages can be worked on independently.
const modules = import.meta.glob('./locales/*/*.js', { eager: true })

const resources = {}
for (const [path, mod] of Object.entries(modules)) {
  const [, lang, area] = path.match(/\.\/locales\/(\w+)\/(\w+)\.js$/)
  resources[lang] ??= { translation: {} }
  resources[lang].translation[area] = mod.default
}

export const LANG_KEY = 'rssgpt.lang'
export const LANGS = ['hi', 'en']

function storedLang() {
  try {
    const v = localStorage.getItem(LANG_KEY)
    return LANGS.includes(v) ? v : null
  } catch {
    return null
  }
}

function applyLang(lng) {
  document.documentElement.lang = lng
  try {
    localStorage.setItem(LANG_KEY, lng)
  } catch {
    // Storage blocked: the choice simply isn't remembered.
  }
}

i18n.use(initReactI18next).init({
  resources,
  lng: storedLang() || 'hi', // Hindi is the default.
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

applyLang(i18n.language)
i18n.on('languageChanged', applyLang)

export default i18n
