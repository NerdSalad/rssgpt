import { useEffect } from 'react'
import { useLocation } from 'react-router'

/**
 * Each public page's title, description and canonical address, set on every
 * route change (index.html carries the home page's for crawlers that run no
 * JavaScript). The signed-in app's pages are kept out of search (vercel.json
 * sends them noindex; this marks them too).
 */
const SITE = 'https://rssgpt.in'
const BASE_DESC = 'RSS-GPT: हिंदी में हिंदुत्व और राष्ट्रवादी नैरेटिव लिखने वाला AI। WhatsApp, Facebook, X और Reddit के लिए तैयार पोस्ट और इमेज कार्ड, आपकी अपनी आवाज़ में।'
const PAGES = {
  '/': { title: 'RSS-GPT | हिंदुत्व नैरेटिव AI, हर कार्यकर्ता और स्वयंसेवक के लिए', desc: BASE_DESC },
  '/signup': { title: 'मुफ़्त खाता बनाएँ | RSS-GPT', desc: 'RSS-GPT पर मुफ़्त खाता बनाएँ और आज का नैरेटिव अपनी आवाज़ में लिखें: हिंदी में, WhatsApp, Facebook, X और Reddit के लिए।' },
  '/login': { title: 'लॉग इन | RSS-GPT', desc: 'RSS-GPT में लॉग इन करें और अपने नैरेटिव लिखें, सहेजें और साझा करें।' },
  '/join': { title: 'टीम से जुड़ें | RSS-GPT', desc: 'RSS-GPT की टीम से जुड़ें: हिंदुत्व और भारतीय संस्कृति को डिजिटल दुनिया में मज़बूत आवाज़ देने के काम में।' },
  '/donate': { title: 'सहयोग करें | RSS-GPT', desc: 'RSS-GPT को सहयोग दें: हर कार्यकर्ता और स्वयंसेवक तक हिंदुत्व का नैरेटिव पहुँचाने के लिए।' },
  '/contact': { title: 'संपर्क | RSS-GPT', desc: 'RSS-GPT की टीम से संपर्क करें।' },
}
const PRIVATE = ['/write', '/posts', '/settings', '/welcome', '/start']

function setMeta(selector, attr, value, create) {
  let el = document.head.querySelector(selector)
  if (!el && create) {
    el = document.createElement(create.tag)
    Object.entries(create.attrs).forEach(([k, v]) => el.setAttribute(k, v))
    document.head.appendChild(el)
  }
  if (el) el.setAttribute(attr, value)
}

export function useRouteSeo() {
  const { pathname } = useLocation()
  useEffect(() => {
    const isPrivate = PRIVATE.some((p) => pathname.startsWith(p))
    const page = PAGES[pathname] || (isPrivate ? { title: 'RSS-GPT', desc: BASE_DESC } : PAGES['/'])
    document.title = page.title
    setMeta('meta[name="description"]', 'content', page.desc)
    setMeta('meta[property="og:title"]', 'content', page.title)
    setMeta('meta[name="twitter:title"]', 'content', page.title)
    setMeta('meta[property="og:url"]', 'content', `${SITE}${pathname}`)
    setMeta('link[rel="canonical"]', 'href', `${SITE}${PAGES[pathname] ? pathname : '/'}`)
    setMeta('meta[name="robots"]', 'content', isPrivate ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
      { tag: 'meta', attrs: { name: 'robots' } })
  }, [pathname])
}
