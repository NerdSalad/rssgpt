import { Children, cloneElement, isValidElement, useEffect, useRef, useState } from 'react'
import { cx } from './util'

function useInView(ref) {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return inView
}

/**
 * Fade-up on first view (M3). With `stagger`, each direct child reveals in
 * turn (60ms apart) and the wrapper itself doesn't move.
 */
export default function Reveal({ as: Tag = 'div', stagger = false, delay = 0, className, style, children, ...rest }) {
  const ref = useRef(null)
  const inView = useInView(ref)

  if (stagger) {
    return (
      <Tag ref={ref} className={className} style={style} {...rest}>
        {Children.map(children, (child, i) =>
          isValidElement(child)
            ? cloneElement(child, {
                className: cx(child.props.className, 'sb-reveal', inView && 'is-in'),
                style: { ...child.props.style, '--rv-delay': `${delay + i * 60}ms` },
              })
            : child,
        )}
      </Tag>
    )
  }

  return (
    <Tag
      ref={ref}
      className={cx('sb-reveal', inView && 'is-in', className)}
      style={{ '--rv-delay': `${delay}ms`, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  )
}
