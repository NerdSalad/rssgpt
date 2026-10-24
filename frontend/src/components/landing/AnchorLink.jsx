import { useLandingScroll } from './scroll'

/** Anchor that scrolls through Lenis; keeps a real href so it works without JS. */
export default function AnchorLink({ id, className, onNavigate, children, ...rest }) {
  const { scrollTo } = useLandingScroll()
  return (
    <a
      href={`#${id}`}
      className={className}
      onClick={(e) => {
        e.preventDefault()
        onNavigate?.()
        scrollTo(`#${id}`)
        history.replaceState(null, '', `#${id}`)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
