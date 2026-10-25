import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutletContext, useSearchParams } from 'react-router'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { ISSUE_SLUGS } from '../data/issues'
import { roleLabel } from '../data/partyRoles'
import { cx, PLATFORMS, RollButton } from '../components/sb'
import StoryList, { StoryCard } from '../components/app/StoryList.jsx'
import { PlatformPicker, TONES, VoiceOptions } from '../components/app/VoicePanel.jsx'
import PreviewPanel from '../components/app/PreviewPanel.jsx'
import RoleVoice from '../components/app/RoleVoice.jsx'
import StoryDetail from '../components/app/StoryDetail.jsx'
import usePreferences from '../components/app/usePreferences.js'
import useMediaQuery from '../components/app/useMediaQuery.js'
import './app.css'

function errorMessage(err, t) {
  if (err?.status === 429 || err?.code === 'quota_exceeded') return t('app.write.quotaExceeded')
  if (err?.code === 'network') return t('common.errors.network')
  if (err?.code && t(`common.errors.${err.code}`, { defaultValue: '' })) return t(`common.errors.${err.code}`)
  return t('common.errors.generic')
}

function ZoneHeading({ id, children, aside }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className="hd m-0 text-[26px] leading-none font-semibold">{children}</h2>
      {aside}
    </div>
  )
}

export default function Write() {
  const { t, i18n } = useTranslation()
  const uiLang = i18n.language
  const { user } = useAuth()
  const { quota, refreshQuota } = useOutletContext() || {}
  const [params] = useSearchParams()
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  // Preselection from ?issue=, and ?story=&platform= (My posts → Regenerate).
  // The voice comes from the user's role, so ?voice= is no longer read here.
  const initialIssue = ISSUE_SLUGS.includes(params.get('issue')) ? params.get('issue') : null
  const initialPlatform = PLATFORMS.includes(params.get('platform')) ? params.get('platform') : 'x'

  const [category, setCategory] = useState('all')
  const [issue, setIssue] = useState(initialIssue)
  const [stories, setStories] = useState([])
  const [storiesLoading, setStoriesLoading] = useState(true)
  const [storiesError, setStoriesError] = useState('')
  const [selectedId, setSelectedId] = useState(params.get('story'))

  const [platform, setPlatform] = useState(initialPlatform)
  const [tone, setTone] = useState('inspiring')
  // The post language follows the UI language until the user picks one.
  const [chosenLang, setChosenLang] = useState(null)
  const language = chosenLang || uiLang

  const [post, setPost] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [refining, setRefining] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [animateKey, setAnimateKey] = useState(0)
  // Today's post per story. The backend allows one post per story per day, so
  // a story that already has one shows that draft instead of writing again.
  const [todays, setTodays] = useState({})
  const [todaysReady, setTodaysReady] = useState(false)
  const remember = useCallback((p) => {
    if (p?.day === api.todayKey()) setTodays((m) => ({ ...m, [p.storyId]: p }))
  }, [])

  // Per-post answers to the preference questions (profile_overrides).
  const prefs = usePreferences(user)
  const [overrides, setOverrides] = useState({})
  const profileOverrides = Object.keys(overrides).length ? overrides : undefined

  const [storiesOpen, setStoriesOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)

  // Load the retrieval stack while the user is still choosing, so the first
  // generate doesn't pay for it (see backend GET /posts/warm).
  useEffect(() => {
    api.warm()
  }, [])

  useEffect(() => {
    let alive = true
    api
      .listPosts({})
      .then((list) => {
        if (!alive) return
        const today = api.todayKey()
        const map = {}
        // Oldest first, so the newest post for a story wins.
        for (const p of [...list].reverse()) if (p.day === today) map[p.storyId] = p
        setTodays(map)
      })
      .catch(() => {})
      .finally(() => alive && setTodaysReady(true))
    return () => {
      alive = false
    }
  }, [])

  // Picking a story shows today's draft for it, if there is one.
  const existing = selectedId ? todays[selectedId] : null
  useEffect(() => {
    if (!todaysReady) return
    const draft = selectedId ? todays[selectedId] : null
    setError('')
    setPost((cur) => draft || (cur && cur.storyId === selectedId ? cur : null))
    setNotice(draft ? t('app.write.todayDraft') : '')
    // Only when the story changes (or today's posts first arrive), not when a
    // draft is written or refined.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, todaysReady])

  useEffect(() => {
    let alive = true
    setStoriesLoading(true)
    setStoriesError('')
    api
      .getStories({ category, issue: issue || undefined, lang: uiLang })
      .then((list) => {
        if (!alive) return
        setStories(list)
        setSelectedId((cur) => (list.some((s) => s.id === cur) ? cur : list[0]?.id ?? cur))
      })
      .catch((err) => alive && setStoriesError(errorMessage(err, t)))
      .finally(() => alive && setStoriesLoading(false))
    return () => {
      alive = false
    }
  }, [category, issue, uiLang, t])

  const selected = stories.find((s) => s.id === selectedId) || null

  // The picked story's full context (summary, kind, source video), fetched on
  // pick and kept, so going back to a story doesn't load it again.
  const [details, setDetails] = useState({})
  const detail = selectedId ? details[`${selectedId}:${uiLang}`] : null
  useEffect(() => {
    if (!selectedId || details[`${selectedId}:${uiLang}`]) return
    let alive = true
    api
      .getStory(selectedId, uiLang)
      .then((d) => alive && setDetails((m) => ({ ...m, [`${selectedId}:${uiLang}`]: d })))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [selectedId, uiLang, details])

  const generate = useCallback(async () => {
    if (!selectedId) {
      setError(t('app.write.pickStory'))
      return
    }
    setError('')
    setNotice('')
    setGenerating(true)
    try {
      const res = await api.generatePost({ storyId: selectedId, platform, tone, language, issue: issue || undefined, profileOverrides })
      setPost(res)
      remember(res)
      setAnimateKey((k) => k + 1)
    } catch (err) {
      if (err?.code === 'duplicate_news_today') {
        // Written on another device or tab: fetch it and show it.
        const list = await api.listPosts({}).catch(() => [])
        const found = list.find((p) => p.storyId === selectedId && p.day === api.todayKey())
        if (found) {
          remember(found)
          setPost(found)
          setNotice(t('app.write.todayDraft'))
          return
        }
      }
      setError(errorMessage(err, t))
    } finally {
      setGenerating(false)
    }
  }, [selectedId, platform, tone, language, issue, profileOverrides, remember, t])

  const refine = useCallback(async (instruction) => {
    if (!post) return
    setError('')
    setRefining(true)
    try {
      const res = await api.refinePost({ postId: post.id, instruction, language: post.language, profileOverrides })
      setPost(res)
      remember(res)
      setNotice('')
      setAnimateKey((k) => k + 1)
    } catch (err) {
      setError(errorMessage(err, t))
    } finally {
      setRefining(false)
    }
  }, [post, profileOverrides, remember, t])

  // Regenerating the same story the same day isn't allowed; the one refinement
  // a post gets is how a fresh version is asked for.
  const regenerate = useCallback(() => refine(t('app.write.regenAsRefine')), [refine, t])

  const toggleVersion = useCallback(async () => {
    if (!post) return
    try {
      const res = await api.toggleVersion(post.id)
      setPost(res)
      remember(res)
    } catch (err) {
      setError(errorMessage(err, t))
    }
  }, [post, remember, t])

  const markShared = useCallback((p) => {
    if (p.status === 'posted') return
    api
      .updatePost(p.id, { status: 'posted' })
      .then((res) => {
        setPost(res)
        remember(res)
      })
      .catch((err) => setError(errorMessage(err, t)))
      .finally(() => refreshQuota?.())
  }, [refreshQuota, remember, t])

  // The daily limit counts published posts, so sharing is what it gates.
  const canPublish = !quota || quota.remaining > 0

  const writeOrRefine = useCallback(() => {
    if (existing) document.getElementById('app-refine')?.focus()
    else generate()
  }, [existing, generate])

  const myRole = roleLabel(user?.role, uiLang, user?.morchaPost)
  const summary = useMemo(
    () => [
      t(`app.write.tones.${TONES.includes(tone) ? tone : 'inspiring'}`),
      myRole || t('app.write.noVoice'),
      language === 'hi' ? 'हिंदी' : 'English',
    ],
    [t, tone, myRole, language],
  )
  // Once a post exists, describe the post, not the current picker settings.
  const shownLang = post?.language || language
  const previewMeta = [t(`common.platforms.${platform}`), summary[0], shownLang === 'hi' ? 'हिंदी' : 'English'].join(' · ')
  const dateline = new Intl.DateTimeFormat(uiLang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())

  const roleVoice = <RoleVoice user={user} prefs={prefs} overrides={overrides} onChange={setOverrides} />

  const options = (
    <VoiceOptions
      tone={tone}
      onTone={setTone}
      language={language}
      onLanguage={setChosenLang}
    />
  )

  const storyList = (
    <StoryList
      headingId="stories-h"
      stories={stories}
      loading={storiesLoading}
      error={storiesError}
      category={category}
      onCategory={setCategory}
      issue={issue}
      onIssue={setIssue}
      selectedId={selectedId}
      onSelect={(s) => {
        setSelectedId(s.id)
        setStoriesOpen(false)
      }}
    />
  )

  const storyContext = selectedId ? (
    <StoryDetail story={detail || selected} loading={!detail} compact={Boolean(post) || generating} />
  ) : null

  const preview = (
    <PreviewPanel
      post={post}
      platform={platform}
      generating={generating}
      refining={refining}
      error={error}
      notice={notice}
      animateKey={animateKey}
      name={user?.name}
      canPublish={canPublish}
      publishLimitText={t('app.write.publishLimit', { limit: quota?.limit ?? 5 })}
      onShared={markShared}
      onRegenerate={regenerate}
      onRefine={refine}
      onToggleVersion={toggleVersion}
    />
  )

  const writeLabel = existing ? t('app.write.refineThis') : t('app.write.write')
  const writeDisabled = !selectedId || refining || (existing && (existing.refined || existing.status === 'posted'))

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2 px-4 pt-6 pb-2 sm:px-10 sm:pt-8">
        <h1 className="hd m-0 text-[clamp(44px,7vw,72px)]">
          {t('app.write.h1a')} <span className="text-saffron">{t('app.write.h1b')}</span> {t('app.write.h1c')}
        </h1>
        <span className="font-mono text-[13px] text-muted">{dateline}</span>
      </div>

      {isDesktop ? (
        <main className="flex flex-1 flex-wrap items-start gap-6 px-10 pt-6 pb-12">
          <section aria-labelledby="stories-h" className="flex min-w-0 flex-[1_1_340px] flex-col gap-4">
            <ZoneHeading id="stories-h">{t('app.write.stories')}</ZoneHeading>
            {storyList}
          </section>

          {/* Centre: the story and the draft, with the write button under them. */}
          <section aria-labelledby="preview-h" className="flex min-w-0 flex-[1.4_1_440px] flex-col gap-4">
            <ZoneHeading id="preview-h" aside={<span className="font-mono text-[12px] text-muted">{previewMeta}</span>}>
              {t('app.write.preview')}
            </ZoneHeading>
            {storyContext}
            {preview}
            <RollButton size="lg" full onClick={writeOrRefine} loading={generating} disabled={writeDisabled}>
              {writeLabel}
            </RollButton>
          </section>

          {/* Right: how the post is written. */}
          <section aria-labelledby="voice-h" className="flex min-w-0 flex-[1_1_320px] flex-col gap-6 rounded-[24px] border-[1.5px] border-ink bg-card p-[26px]">
            <ZoneHeading id="voice-h">{t('app.write.voice')}</ZoneHeading>
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2.5 p-0 text-[14px] font-semibold text-ink-2">{t('app.write.platform')}</legend>
              <PlatformPicker value={platform} onChange={setPlatform} />
            </fieldset>
            {roleVoice}
            {options}
          </section>
        </main>
      ) : (
        <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-28">
          <section aria-labelledby="stories-h" className="flex flex-col gap-3">
            <h2 id="stories-h" className="sr-only-sb">{t('app.write.stories')}</h2>
            {storiesOpen || !selected ? (
              <>
                {storyList}
                {selected && (
                  <RollButton variant="secondary" size="sm" arrow={false} onClick={() => setStoriesOpen(false)} className="self-start">
                    {t('app.write.done')}
                  </RollButton>
                )}
              </>
            ) : (
              <StoryCard
                as="div"
                story={selected}
                selected
                action={
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] tracking-[.08em] text-muted uppercase">{t('app.write.story')}</span>
                    <button type="button" onClick={() => setStoriesOpen(true)} className="min-h-11 px-2 text-[14px] font-semibold text-saffron-deep underline underline-offset-4">
                      {t('app.write.change')}
                    </button>
                  </div>
                }
              />
            )}
          </section>

          <PlatformPicker value={platform} onChange={setPlatform} scroll />

          <section aria-label={t('app.write.voice')} className="flex flex-col gap-3">
            <button
              type="button"
              aria-expanded={optionsOpen}
              aria-controls="write-options"
              onClick={() => setOptionsOpen((o) => !o)}
              className="flex min-h-11 flex-wrap items-center gap-2 text-left"
            >
              <span className="sr-only-sb">{t('app.write.options')}: </span>
              {summary.map((s, i) => (
                <span
                  key={i}
                  className={cx(
                    'inline-flex min-h-8 items-center rounded-full px-3 text-[13px]',
                    i === 0 ? 'bg-saffron font-semibold text-ink' : 'bg-paper-2 font-medium text-ink-2',
                  )}
                >
                  {s}
                </span>
              ))}
              <span aria-hidden="true" className={cx('ml-1 inline-block text-[18px] leading-none transition-transform duration-300', optionsOpen && 'rotate-45')}>+</span>
            </button>
            {optionsOpen && (
              <div id="write-options" className="flex flex-col gap-6 rounded-[24px] border-[1.5px] border-ink bg-card p-5">
                {roleVoice}
                {options}
              </div>
            )}
          </section>

          <section aria-labelledby="preview-h" className="flex flex-col gap-3">
            <ZoneHeading id="preview-h" aside={<span className="font-mono text-[12px] text-muted">{previewMeta}</span>}>
              {t('app.write.preview')}
            </ZoneHeading>
            {storyContext}
            {preview}
          </section>

          <div className="app-sticky-write fixed inset-x-0 z-20 bg-[linear-gradient(180deg,rgba(243,238,228,0)_0%,var(--color-paper)_30%)] px-4 pt-4">
            <RollButton full onClick={writeOrRefine} loading={generating} disabled={writeDisabled}>
              {writeLabel}
            </RollButton>
          </div>
        </main>
      )}
    </>
  )
}
