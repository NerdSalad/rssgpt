import { flushSync } from 'react-dom'
import i18n from '.'
import { prefersReducedMotion } from '../components/sb/util'

// The language on its way: the browser changes the page a frame after the press.
let going = null

/**
 * Change the page's language when someone asks for it: the new language opens
 * in a circle from the control that was pressed (`from`, else the middle of the
 * screen). The circle is in index.css, "Language change".
 */
export function switchLang(code, from) {
  if (code === (going ?? i18n.language)) return
  going = code
  const change = () => {
    if (going === code) going = null
    flushSync(() => { i18n.changeLanguage(code) })
  }
  if (prefersReducedMotion()) return change()
  if (!document.startViewTransition) {
    // Older phones: the new language fades in.
    change()
    document.getElementById('root')?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' })
    return
  }
  const box = from?.getBoundingClientRect()
  const x = box ? box.left + box.width / 2 : innerWidth / 2
  const y = box ? box.top + box.height / 2 : innerHeight / 2
  const { style } = document.documentElement
  style.setProperty('--lang-x', `${x}px`)
  style.setProperty('--lang-y', `${y}px`)
  style.setProperty('--lang-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`)
  // A second press during the circle skips the first one, which rejects `ready`.
  document.startViewTransition(change).ready.catch(() => {})
}
