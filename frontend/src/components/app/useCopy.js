import { useCallback, useEffect, useRef, useState } from 'react'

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
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), ms)
  }, [ms])

  return [copied, copy]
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
