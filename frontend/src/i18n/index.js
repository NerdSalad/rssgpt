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

/** Store the language choice (it is only stored once someone makes one). */
export function rememberLang(lng) {
  try {
    localStorage.setItem(LANG_KEY, lng)
  } catch {
    // Storage blocked: the choice simply isn't remembered.
  }
}

// Read before anything is written: a browser with no stored language is a
// first visit, which is when the landing page asks (components/landing/LangPopup).
const initialLang = storedLang()
export const HAD_STORED_LANG = initialLang !== null

function applyLang(lng) {
  document.documentElement.lang = lng
}

i18n.use(initReactI18next).init({
  resources,
  lng: initialLang || 'hi', // Hindi is the default.
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

applyLang(i18n.language)
// A change is a choice: remember it. i18next also announces the starting
// language while it initialises; that one is not a choice, so it is skipped.
let startup = true
i18n.on('languageChanged', (lng) => {
  applyLang(lng)
  const isStartup = startup && lng === (initialLang || 'hi')
  startup = false
  if (!isStartup) rememberLang(lng)
})

export default i18n
