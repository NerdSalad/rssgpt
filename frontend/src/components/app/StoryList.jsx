import { useTranslation } from 'react-i18next'
import { ISSUES } from '../../data/issues'
import { cx, Pill, Select } from '../sb'

export const CATEGORIES = ['all', 'own', 'opposition', 'general']

/** One story card. Selected: ink border and a saffron notch on the left. */
export function StoryCard({ story, selected, onSelect, as = 'button', action }) {
  const { t } = useTranslation()
  const meta = [story.source, story.time, story.category === 'opposition' && t('app.write.filters.opposition')].filter(Boolean).join(' · ')
  const Tag = as
  return (
    <Tag
      {...(as === 'button' ? { type: 'button', 'aria-pressed': selected, onClick: () => onSelect?.(story) } : {})}
      className={cx(
        'relative flex w-full flex-col gap-2 rounded-[24px] border-[1.5px] bg-card py-[18px] pr-5 text-left text-ink',
        as === 'button' && 'app-story',
        selected ? 'border-ink pl-[26px]' : 'border-line pl-5 hover:border-ink-2',
      )}
    >
      {selected && <span aria-hidden="true" className="absolute top-[22px] -left-[1.5px] h-9 w-2 rounded-r-full bg-saffron" />}
      {action}
      <span className="font-serif text-[17px] leading-[1.45] font-bold sm:text-[18px]">{story.headline}</span>
      <span className="font-mono text-[12px] text-muted">{meta}</span>
    </Tag>
  )
}

/** Today's stories: category pills, optional issue filter, the list. */
export default function StoryList({ stories, loading, error, category, onCategory, issue, onIssue, selectedId, onSelect, headingId }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={t('app.write.filterLabel')} className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((c) => (
          <Pill key={c} selected={category === c} onClick={() => onCategory(c)} className={category === c ? '' : 'border-ink! bg-transparent! hover:bg-paper-2!'}>
            {t(`app.write.filters.${c}`)}
          </Pill>
        ))}
      </div>
      <label className="flex items-center gap-3">
        <span className="shrink-0 text-[14px] font-semibold text-ink-2">{t('app.write.topic')}</span>
        <Select value={issue || ''} onChange={(e) => onIssue(e.target.value || null)} className="h-11! text-[15px]!">
          <option value="">{t('app.write.allTopics')}</option>
          {ISSUES.map((i) => (
            <option key={i.slug} value={i.slug}>{t(`issues.${i.slug}.title`)}</option>
          ))}
        </Select>
      </label>

      {loading ? (
        <ul aria-busy="true" aria-label={t('app.write.loadingStories')} className="m-0 flex list-none flex-col gap-2.5 p-0">
          {[0, 1, 2].map((i) => (
            <li key={i} className="app-shimmer flex h-[104px] flex-col gap-3 rounded-[24px] border-[1.5px] border-line bg-card p-5">
              <span className="h-4 w-11/12 rounded-full bg-paper-2" />
              <span className="h-4 w-2/3 rounded-full bg-paper-2" />
              <span className="mt-auto h-3 w-1/3 rounded-full bg-paper-2" />
            </li>
          ))}
        </ul>
      ) : error ? (
        <p role="alert" className="m-0 rounded-[24px] border-[1.5px] border-critical bg-card p-5 text-critical">{error}</p>
      ) : stories.length === 0 ? (
        <p className="m-0 rounded-[24px] border-[1.5px] border-dashed border-line p-5 text-muted">{t('app.write.noStories')}</p>
      ) : (
        <ul aria-labelledby={headingId} className="m-0 flex list-none flex-col gap-2.5 p-0">
          {stories.map((s) => (
            <li key={s.id}>
              <StoryCard story={s} selected={s.id === selectedId} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
