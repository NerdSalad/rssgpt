import Reveal from './Reveal'
import { cx } from './util'

const supportsViewTimeline =
  typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: view()')

/**
 * Lines that fill from faint to full as they scroll through the viewport (M8).
 * Uses the CSS view() timeline; browsers without it get a plain Reveal.
 */
export default function ScrollFill({ as: Tag = 'p', lines, accent = lines.length - 1, accentClassName = 'text-saffron', className, lineClassName }) {
  const content = lines.map((line, i) => (
    <span key={i} className={cx('block', supportsViewTimeline && 'sb-fill', i === accent && accentClassName, lineClassName)}>
      {line}
    </span>
  ))
  if (supportsViewTimeline) return <Tag className={className}>{content}</Tag>
  return (
    <Reveal as={Tag} className={className}>
      {content}
    </Reveal>
  )
}
