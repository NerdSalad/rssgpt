import { useCallback, useEffect, useRef, useState } from 'react'
import i18n from '../../i18n'

/**
 * On a phone the button's tick is easy to miss: a short note at the bottom
 * of the screen says the text is on the clipboard. One at a time.
 */
export function copiedToast() {
  if (typeof window === 'undefined' || !window.matchMedia?.('(max-width: 640px)').matches) return
  document.getElementById('rssgpt-copied')?.remove()
  const el = document.createElement('div')
  el.id = 'rssgpt-copied'
  el.setAttribute('role', 'status')
  el.textContent = `✓ ${i18n.t('app.write.copiedToast')}`
  Object.assign(el.style, {
    position: 'fixed', left: '50%', bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
    transform: 'translate(-50%, 12px)', opacity: '0', zIndex: '9999',
    background: '#1c130d', color: '#fff', padding: '12px 20px', borderRadius: '999px',
    fontSize: '15px', fontWeight: '600', boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
    borderLeft: '4px solid #f07a1a', whiteSpace: 'nowrap', pointerEvents: 'none',
    transition: 'opacity .2s ease, transform .2s ease',
  })
  document.body.appendChild(el)
  requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translate(-50%, 0)' })
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translate(-50%, 12px)' }, 1800)
  setTimeout(() => el.remove(), 2100)
}

/** Clipboard copy with a short-lived "copied" flag. */
export default function useCopy(ms = 1800) {
  const [copied, setCopied] = useState(false)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Older browsers / insecure origins: fall back to a hidden textarea.
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    copiedToast()
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), ms)
  }, [ms])

  return [copied, copy]
}

/**
 * The post without hashtags, for Reddit, where they read as spam: the tags go,
 * and an inline #जय_श्री_राम becomes "जय श्री राम".
 */
export function withoutHashtags(post) {
  const strip = (s) =>
    (s || '')
      .split('\n')
      .filter((line) => !(line.trim() && line.trim().split(/\s+/).every((w) => w.startsWith('#'))))
      .join('\n')
      .replace(/(^|\s)#([^\s#]+)/g, (_, pre, word) => pre + word.replace(/_/g, ' '))
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  return { ...post, tags: [], text: strip(post.text), fullText: post.fullText ? strip(post.fullText) : post.fullText }
}

/** The full text of a post as it should be pasted or shared. */
export const postText = (post) =>
  post.fullText || [post.headline, post.text, post.tags?.join(' ')].filter(Boolean).join('\n\n')

/**
 * Where "Post to …" sends a post, with the text exactly as shown (Hindi or
 * English, original or translated). X, WhatsApp and Reddit take the text in
 * the link. Facebook lets no site prefill a post, so it gets the text on the
 * clipboard (`copy`) and opens Facebook to paste it. Instagram has no web
 * composer: copy only (null).
 */
export function shareTarget(platform, text) {
  const enc = encodeURIComponent
  if (platform === 'x') return { url: `https://twitter.com/intent/tweet?text=${enc(text)}` }
  if (platform === 'whatsapp') return { url: `https://wa.me/?text=${enc(text)}` }
  if (platform === 'reddit') {
    // The first line is the headline: Reddit's title (300 characters at most).
    const [first, ...rest] = text.trim().split('\n')
    const title = first.trim().slice(0, 300)
    const body = rest.join('\n').trim()
    return { url: `https://www.reddit.com/submit?type=TEXT&title=${enc(title)}&text=${enc(body)}` }
  }
  if (platform === 'facebook') return { url: 'https://www.facebook.com/', copy: true }
  return null
}
