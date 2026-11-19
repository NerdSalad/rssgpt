import { useTranslation } from 'react-i18next'
import { cx } from '../sb'

/** Page numbers with ellipses: 1 … 4 5 6 … 12. */
export function pageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const items = [1]
  const from = Math.max(2, current - 1)
  const to = Math.min(total - 1, current + 1)
  if (from > 2) items.push('…')
  for (let i = from; i <= to; i++) items.push(i)
  if (to < total - 1) items.push('…')
  items.push(total)
  return items
}

/** ← Previous, the page numbers, Next →. Nothing when there is one page. */
export default function Pager({ current, total, onGo }) {
  const { t } = useTranslation()
  if (total <= 1) return null
  const go = (n) => onGo(Math.min(Math.max(1, n), total))
  return (
    <nav aria-label={t('app.feed.pages')} className="flex flex-wrap items-center justify-center gap-2 pt-2">
      <button type="button" onClick={() => go(current - 1)} disabled={current === 1} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink px-5 text-[16px] font-semibold disabled:opacity-40">
        ← {t('app.feed.prev')}
      </button>
      {pageItems(current, total).map((item, i) =>
        item === '…' ? (
          <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-[16px] text-muted">…</span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => go(item)}
            aria-current={item === current ? 'page' : undefined}
            aria-label={t('app.feed.pageN', { n: item })}
            className={cx('inline-flex size-12 items-center justify-center rounded-full font-mono text-[16px] font-semibold', item === current ? 'bg-ink text-paper' : 'border-[1.5px] border-line hover:border-ink')}
          >
            {item}
          </button>
        ),
      )}
      <button type="button" onClick={() => go(current + 1)} disabled={current === total} className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink px-5 text-[16px] font-semibold disabled:opacity-40">
        {t('app.feed.next')} →
      </button>
    </nav>
  )
}
