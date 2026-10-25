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

/** Share URL for platforms that accept prefilled text; null for copy-only ones. */
export function shareUrl(platform, text) {
  if (platform === 'x') return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`
  if (platform === 'whatsapp') return `https://wa.me/?text=${encodeURIComponent(text)}`
  return null
}
