import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, Icons } from '../sb'

/** A typed tag tidied the way the server stores it: a leading #, spaces as underscores. */
function tidyTag(raw) {
  const text = String(raw || '').trim().replace(/^#+/, '').replace(/[।.,!?;:"'“”‘’()[\]{}]/g, '').trim()
    .replace(/[\s\-–—]+/g, '_').replace(/^_+|_+$/g, '')
  return text ? `#${text}` : ''
}

/**
 * A topic-flow post's hashtags as chips to remove, a box to add one, and the
 * topic's and the party's suggestions one tap away. Every change goes to
 * onChange with the whole list; the server rewrites the post's last line.
 */
export default function HashtagEditor({ tags, onChange, suggestions = [], saving = false, error = '', max = 10 }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState('')
  const has = (tag) => tags.some((x) => x.toLowerCase() === tag.toLowerCase())
  // A default someone removed is offered back here.
  const offered = suggestions.filter((s) => !has(s))

  const add = (e) => {
    e.preventDefault()
    const tag = tidyTag(draft)
    if (!tag) return
    setDraft('')
    if (has(tag) || tags.length >= max) return
    onChange([...tags, tag])
  }

  return (
    <section aria-label={t('app.tags.title')} className="flex flex-col gap-3 rounded-[18px] border-[1.5px] border-ink bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="m-0 text-[16px] font-bold text-ink">{t('app.tags.title')}</p>
        <span className={cx('text-[13px]', error ? 'text-critical' : 'text-muted')} aria-live="polite">
          {saving ? t('app.tags.saving') : error || t('app.tags.sub')}
        </span>
      </div>

      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {tags.length === 0 && <li className="text-[14px] text-muted">{t('app.tags.none')}</li>}
        {tags.map((tag) => (
          <li key={tag} className="inline-flex h-9 items-center gap-1 rounded-full bg-saffron-tint pr-1 pl-3 font-serif text-[15px] font-semibold text-ink">
            {tag}
            <button
              type="button"
              onClick={() => onChange(tags.filter((x) => x !== tag))}
              aria-label={t('app.tags.remove', { tag })}
              className="grid size-7 place-items-center rounded-full text-ink transition-colors hover:bg-saffron/30"
            >
              <Icons.Close size={14} />
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={add} className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('app.tags.placeholder')}
          aria-label={t('app.tags.placeholder')}
          maxLength={80}
          className="h-11 min-w-0 flex-1 rounded-full border-[1.5px] border-ink bg-paper px-4 text-[15px] text-ink outline-none placeholder:text-muted focus:border-saffron"
        />
        <button
          type="submit"
          disabled={!tidyTag(draft) || tags.length >= max}
          className="h-11 shrink-0 rounded-full bg-saffron px-4 text-[15px] font-semibold text-ink transition-opacity disabled:opacity-50"
        >
          {t('app.tags.add')}
        </button>
      </form>

      {offered.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-[13px] font-semibold text-muted">{t('app.tags.suggested')}</p>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {offered.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  onClick={() => tags.length < max && onChange([...tags, tag])}
                  disabled={tags.length >= max}
                  aria-label={t('app.tags.addOne', { tag })}
                  className="inline-flex h-9 items-center rounded-full border-[1.5px] border-dashed border-line px-3 font-serif text-[15px] text-ink-2 transition-colors hover:border-saffron hover:bg-saffron-tint disabled:opacity-50"
                >
                  + {tag}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
