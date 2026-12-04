import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { track } from '../analytics/tracker.js'
import { useTranslation } from 'react-i18next'
import { useOutletContext, useSearchParams } from 'react-router'
import * as api from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { OPPOSITION_PARTIES } from '../data/bjpLeaders'
import { ISSUE_SLUGS } from '../data/issues'
import { roleLabel } from '../data/partyRoles'
import { cx, PLATFORMS, RollButton } from '../components/sb'
import StoryFeed, { TABS } from '../components/app/StoryFeed.jsx'
import { LEVELS } from '../components/app/feedShared.jsx'
import { VoiceOptions } from '../components/app/VoicePanel.jsx'
import PreviewPanel from '../components/app/PreviewPanel.jsx'
import StoryDetail from '../components/app/StoryDetail.jsx'
import SanghFeed from '../components/app/SanghFeed.jsx'
import useMediaQuery from '../components/app/useMediaQuery.js'
import './app.css'

function errorMessage(err, t) {
  if (err?.code === 'guest_locked') return t('app.guest.locked')
  if (err?.status === 429 || err?.code === 'quota_exceeded') return t('app.write.quotaExceeded')
  if (err?.code === 'network') return t('common.errors.network')
  if (err?.code && t(`common.errors.${err.code}`, { defaultValue: '' })) return t(`common.errors.${err.code}`)
  return t('common.errors.generic')
}

function ZoneHeading({ id, children, aside }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className="hd m-0 text-[32px] leading-none font-semibold">{children}</h2>
      {aside}
    </div>
  )
}

export default function Write() {
  const { t, i18n } = useTranslation()
  const uiLang = i18n.language
  const { user } = useAuth()
  const { quota, refreshQuota, audience = 'neta', askAudience } = useOutletContext() || {}
  const [params, setRouterParams] = useSearchParams()
  // Two changes in one tick (a chip's clear, then the page back to 1) must build on each other: the router's
  // own functional form gives both the same old address, so the second undid the first.
  const latestParams = useRef(params)
  latestParams.current = params
  const setParams = useCallback((next, opts) => {
    const value = typeof next === 'function' ? next(new URLSearchParams(latestParams.current)) : next
    latestParams.current = new URLSearchParams(value)
    setRouterParams(value, opts)
  }, [setRouterParams])
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  // Preselection from ?issue=, and ?story=&platform= (My posts → Regenerate).
  // The voice comes from the user's role, so ?voice= is no longer read here.
  const initialIssue = ISSUE_SLUGS.includes(params.get('issue')) ? params.get('issue') : null
  // No platform is picked before writing any more (WhatsApp's length is the
  // default); the finished post has a button for every platform.
  const initialPlatform = PLATFORMS.includes(params.get('platform')) ? params.get('platform') : PLATFORMS[0]

  const [issue, setIssue] = useState(initialIssue)
  const [stories, setStories] = useState([])
  const [storiesLoading, setStoriesLoading] = useState(true)
  const [storiesError, setStoriesError] = useState('')
  // Two pages, like AmbedkarGPT: the feed (no ?story=) and the writer for one
  // story (?story=<id>). Both live in the URL, so Back returns to the feed at
  // the same page.
  const selectedId = params.get('story')
  // ?post=<id>: a post opened from My posts, shown on its story's page.
  const postParam = params.get('post')
  const page = Number(params.get('page')) || 1
  const setPage = useCallback((n) => {
    setParams((p) => {
      const next = new URLSearchParams(p)
      if (n > 1) next.set('page', String(n))
      else next.delete('page')
      return next
    })
  }, [setParams])
  const openStory = useCallback((s) => {
    track('story_open', { category: s?.category || '', level: s?.scope || 'national' })
    setParams((p) => {
      const next = new URLSearchParams(p)
      next.set('story', s.id)
      next.delete('post')
      return next
    })
    window.scrollTo({ top: 0 })
  }, [setParams])
  const backToFeed = useCallback(() => {
    setParams((p) => {
      const next = new URLSearchParams(p)
      next.delete('story')
      next.delete('post')
      return next
    })
    // The feed opens from its top, not at the scroll of the post just read.
    window.scrollTo({ top: 0 })
  }, [setParams])

  const [platform, setPlatform] = useState(initialPlatform)
  // The master account writes assertive by default; everyone else, inspiring.
  // There is no tone picker: the master account writes assertive, everyone else inspiring.
  const tone = user?.preset === 'master' ? 'assertive' : 'inspiring'
  // Posts are written in Hindi unless the user picks English for this one.
  const [chosenLang, setChosenLang] = useState(null)
  const language = chosenLang || 'hi'

  const [post, setPost] = useState(null)
  const [generating, setGenerating] = useState(false)
  const [refining, setRefining] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [animateKey, setAnimateKey] = useState(0)
  // Bumped when a narrative has just been written: the writer is shown its image first, the text a button away.
  const [openImage, setOpenImage] = useState(0)
  // Today's post per story. The backend allows one post per story per day, so
  // a story that already has one shows that draft instead of writing again.
  const [todays, setTodays] = useState({})
  const [todaysReady, setTodaysReady] = useState(false)
  // The rail's "Your recent posts": the newest three.
  const [recent, setRecent] = useState([])
  const remember = useCallback((p) => {
    if (!p) return
    if (p.day === api.todayKey()) setTodays((m) => ({ ...m, [p.storyId]: p }))
    setRecent((r) => [p, ...r.filter((x) => x.id !== p.id)].slice(0, 3))
  }, [])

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
        setRecent([...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 3))
      })
      .catch(() => {})
      .finally(() => alive && setTodaysReady(true))
    return () => {
      alive = false
    }
  }, [])

  // A post opened from My posts: fetched by id, it is what the page shows.
  useEffect(() => {
    if (!postParam) return undefined
    let alive = true
    api
      .getPost(postParam)
      .then((p) => {
        if (!alive || !p) return
        setPost(p)
        if (PLATFORMS.includes(p.platform)) setPlatform(p.platform)
        setNotice('')
        setError('')
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [postParam])

  // Picking a story shows today's draft for it, if there is one.
  const existing = selectedId ? todays[selectedId] : null
  useEffect(() => {
    if (!todaysReady || postParam) return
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
    // Loading starts true; a language switch re-shows the same rows (cached), so no loading state again.
    setStoriesError('')
    api
      .getStories({ lang: uiLang })
      .then((list) => {
        if (!alive) return
        setStories(list)
      })
      .catch((err) => alive && setStoriesError(errorMessage(err, t)))
      .finally(() => alive && setStoriesLoading(false))
    return () => {
      alive = false
    }
  }, [uiLang, t])

  // A swayamsevak's feed: stories from the Sarsanghchalak's speeches.
  const [sangh, setSangh] = useState({ stories: [], loading: true, error: '' })
  const [sanghCount, setSanghCount] = useState(null)
  useEffect(() => {
    if (audience !== 'sangh') return undefined
    let alive = true
    setSangh((s) => ({ ...s, loading: s.loading || s.stories.length === 0, error: '' }))
    api.getSanghCount().then((count) => alive && setSanghCount(count)).catch(() => {})
    api
      .getSanghStories({
        lang: uiLang,
        onUpdate: (list) => alive && setSangh({ stories: list, loading: false, error: '' }),
      })
      .then((list) => alive && setSangh({ stories: list, loading: false, error: '' }))
      .catch((err) => alive && setSangh({ stories: [], loading: false, error: errorMessage(err, t) }))
    return () => {
      alive = false
    }
  }, [audience, uiLang, t])

  const sanghStory = sangh.stories.find((s) => s.id === selectedId) || null
  const selected = stories.find((s) => s.id === selectedId) || sanghStory
  // A Sangh story is written as a swayamsevak: no party role or party questions.
  const isSangh = Boolean(sanghStory) || (audience === 'sangh' && !stories.some((s) => s.id === selectedId))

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
      const res = await api.generatePost({ storyId: selectedId, platform, tone, language, issue: issue || undefined })
      if (postParam) {
        setParams((p) => {
          const next = new URLSearchParams(p)
          next.delete('post')
          return next
        }, { replace: true })
      }
      setPost(res)
      remember(res)
      setAnimateKey((k) => k + 1)
      setOpenImage((k) => k + 1)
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
  }, [selectedId, platform, tone, language, issue, remember, t, postParam, setParams])

  const refine = useCallback(async (instruction) => {
    if (!post) return
    setError('')
    setRefining(true)
    try {
      const res = await api.refinePost({ postId: post.id, instruction, language: post.language })
      setPost(res)
      remember(res)
      setNotice('')
      setAnimateKey((k) => k + 1)
    } catch (err) {
      setError(errorMessage(err, t))
    } finally {
      setRefining(false)
    }
  }, [post, remember, t])

  // Regenerating the same story the same day isn't allowed; the one refinement
  // a post gets is how a fresh version is asked for.
  const regenerate = useCallback(() => refine(t('app.write.regenAsRefine')), [refine, t])

  // A topic-flow post: its hashtags are saved and the post text comes back
  // ending with them.
  // While the narrative is shown as an image, the story steps aside;
  // "Back to the text" brings it back.
  const [imageOpen, setImageOpen] = useState(false)
  // Bumped by the top-left button to leave the image for the text.
  const [exitImage, setExitImage] = useState(0)
  // On a desktop, once the post is written, what can be done with it takes
  // the right column (in place of the voice); writing again means going back.
  const [actionsEl, setActionsEl] = useState(null)
  const [tagsSaving, setTagsSaving] = useState(false)
  const [tagsError, setTagsError] = useState('')
  const saveHashtags = useCallback(async (next) => {
    if (!post) return
    const before = post
    setPost({ ...post, tags: next })
    setTagsSaving(true)
    setTagsError('')
    try {
      const res = await api.updatePost(post.id, { hashtags: next })
      setPost(res)
      remember(res)
    } catch {
      setPost(before)
      setTagsError(t('app.tags.saveFailed'))
    } finally {
      setTagsSaving(false)
    }
  }, [post, remember, t])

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
  const canPublish = !quota || quota.unlimited || quota.remaining > 0

  // A story can be written again with other options (platform, language): each press is a new post. Earlier drafts stay in My posts.
  const writeOrRefine = generate

  const myRole = isSangh ? t('app.audience.sangh') : roleLabel(user?.role, uiLang, user?.morchaPost)
  const summary = useMemo(
    () => [
      myRole || t('app.write.noVoice'),
      language === 'hi' ? 'हिंदी' : 'English',
    ],
    [t, myRole, language],
  )
  // Once a post exists, describe the post, not the current picker settings.
  const shownLang = post?.language || language
  const previewMeta = shownLang === 'hi' ? 'हिंदी' : 'English'
  const dateline = new Intl.DateTimeFormat(uiLang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date())

  const options = (
    <VoiceOptions
      language={language}
      onLanguage={setChosenLang}
    />
  )

  const feed = (
    <StoryFeed
      stories={stories}
      loading={storiesLoading}
      error={storiesError}
      // An old ?tab=general link falls back to party news.
      tab={TABS.includes(params.get('tab')) ? params.get('tab') : 'own'}
      onTab={(tb) => {
        setParams((p) => {
          const next = new URLSearchParams(p)
          next.set('tab', tb)
          next.delete('page')
          return next
        })
      }}
      // National or state news, and under state which state; both in the URL.
      level={LEVELS.includes(params.get('level')) ? params.get('level') : 'national'}
      onLevel={(lv) => {
        setParams((p) => {
          const next = new URLSearchParams(p)
          if (lv === 'national') next.delete('level')
          else next.set('level', lv)
          next.delete('region')
          next.delete('page')
          return next
        })
      }}
      region={params.get('region') || ''}
      onRegion={(r) => {
        setParams((p) => {
          const next = new URLSearchParams(p)
          next.set('region', r)
          next.delete('page')
          return next
        })
      }}
      userState={user?.state || ''}
      issue={issue}
      onIssue={setIssue}
      page={page}
      onPage={setPage}
      written={todays}
      onSelect={openStory}
      recent={recent}
      quota={quota}
    />
  )

  const storyContext = selectedId ? (
    <StoryDetail story={detail || selected} loading={!detail} compact={Boolean(post) || generating} />
  ) : null

  // A story about the Congress or the Samajwadi Party gets the card made for the opposition; a post
  // of the opposition stance whose story is not at hand gets the Congress's.
  const storyTenant = (detail || selected)?.tenant
  const againstParty = post?.sangh ? '' : OPPOSITION_PARTIES.includes(storyTenant) ? storyTenant : post?.stance === 'oppose' ? 'congress' : ''

  const preview = (
    <PreviewPanel
      post={post}
      platform={platform}
      generating={generating}
      refining={refining}
      error={error}
      notice={notice}
      animateKey={animateKey}
      name={user?.isGuest ? t('app.guest.name') : user?.name}
      against={againstParty}
      speaker={againstParty ? (detail || selected)?.speakerHi || '' : ''}
      canPublish={canPublish}
      publishLimitText={t('app.write.publishLimit', { limit: quota?.limit ?? 5 })}
      onShared={markShared}
      onRegenerate={regenerate}
      onRefine={refine}
      onNextAngle={generate}
      onHashtags={saveHashtags}
      onImageMode={setImageOpen}
      exitImage={exitImage}
      openImage={openImage}
      tagsSaving={tagsSaving}
      tagsError={tagsError}
      role={myRole}
      onToggleVersion={toggleVersion}
      actionsEl={isDesktop && post ? actionsEl : null}
    />
  )

  const writeLabel = existing || post ? t('app.write.writeAgain') : t('app.write.write')
  const writeDisabled = !selectedId || refining

  // Top left: back to every narrative; while the post is shown as an image,
  // back to the text instead. Black with white words, saffron on hover, as the
  // page's other buttons (Make an image).
  const backLink = imageOpen ? (
    <button
      type="button"
      onClick={() => setExitImage((n) => n + 1)}
      className="inline-flex min-h-12 items-center gap-2 self-start rounded-full border-[1.5px] border-ink bg-ink px-5 text-[17px] font-semibold text-paper transition-colors duration-300 hover:border-saffron-deep hover:bg-saffron-deep"
    >
      ← {t('app.image.back')}
    </button>
  ) : (
    <button
      type="button"
      onClick={backToFeed}
      className="inline-flex min-h-12 items-center gap-2 self-start rounded-full border-[1.5px] border-ink bg-ink px-5 text-[17px] font-semibold text-paper transition-colors duration-300 hover:border-saffron-deep hover:bg-saffron-deep"
    >
      ← {t('app.feed.back')}
    </button>
  )

  // Page one: the rail and every story (Addendum 3 A).
  if (!selectedId) {
    if (audience === 'sangh') {
      return (
        <main className="flex flex-1 flex-col">
      <SanghFeed stories={sangh.stories} totalCount={sanghCount} loading={sangh.loading} error={sangh.error} onSelect={openStory} onSwitch={askAudience} />
        </main>
      )
    }
    return <main className="flex flex-1 flex-col">{feed}</main>
  }

  // Page two: one story, its preview and the writer.
  return (
    <>
      {/* On a phone the back button has its own row; on a desktop it sits beside the Preview heading. */}
      {!isDesktop && (
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 pt-6 pb-2 sm:px-10 sm:pt-8">
          {backLink}
          {!isSangh && <span className="font-mono text-[13px] text-muted">{dateline}</span>}
        </div>
      )}

      {isDesktop ? (
        <main className="flex flex-1 flex-wrap items-start gap-6 px-10 pt-8 pb-12">
          {/* Centre: the back button and the Preview heading on one line, then the story and the draft, the write button under them. */}
          <section aria-labelledby="preview-h" className="flex min-w-0 flex-[1.6_1_560px] flex-col gap-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              {backLink}
              <div className="min-w-0 flex-1">
                <ZoneHeading id="preview-h" aside={<span className="font-mono text-[12px] text-muted">{previewMeta}</span>}>
                  {t('app.write.preview')}
                </ZoneHeading>
              </div>
            </div>
            {!imageOpen && storyContext}
            {preview}
            {!post && (
              <RollButton size="lg" full onClick={writeOrRefine} loading={generating} disabled={writeDisabled}>
                {writeLabel}
              </RollButton>
            )}
          </section>

          {/* Right: how the post is written; once it is, what to do with it. */}
          {post ? (
            <section aria-labelledby="next-h" className="flex min-w-0 flex-[1_1_340px] flex-col gap-5 rounded-[24px] border-[1.5px] border-ink bg-card p-[26px]">
              <ZoneHeading id="next-h">{t('app.write.next')}</ZoneHeading>
              <div ref={setActionsEl} />
            </section>
          ) : (
            <section aria-labelledby="voice-h" className="flex min-w-0 flex-[1_1_340px] flex-col gap-6 rounded-[24px] border-[1.5px] border-ink bg-card p-[26px]">
              <ZoneHeading id="voice-h">{t('app.write.voice')}</ZoneHeading>
              {options}
            </section>
          )}
        </main>
      ) : (
        <main className="flex flex-1 flex-col gap-4 px-4 pt-4 pb-28">
          {!imageOpen && storyContext}


          {!post && <section aria-label={t('app.write.voice')} className="flex flex-col gap-3">
            <button
              type="button"
              aria-expanded={optionsOpen}
              aria-controls="write-options"
              onClick={() => setOptionsOpen((o) => !o)}
              className="flex min-h-11 flex-wrap items-center gap-2 text-left"
            >
              <span className="sr-only-sb">{t('app.write.options')}: </span>
              {summary.map((x, i) => (
                <span
                  key={i}
                  className={cx(
                    'inline-flex min-h-8 items-center rounded-full px-3 text-[13px]',
                    i === 0 ? 'bg-saffron font-semibold text-ink' : 'bg-paper-2 font-medium text-ink-2',
                  )}
                >
                  {x}
                </span>
              ))}
              <span aria-hidden="true" className={cx('ml-1 inline-block text-[18px] leading-none transition-transform duration-300', optionsOpen && 'rotate-45')}>+</span>
            </button>
            {optionsOpen && (
              <div id="write-options" className="flex flex-col gap-6 rounded-[24px] border-[1.5px] border-ink bg-card p-5">
                {options}
              </div>
            )}
          </section>}

          <section aria-labelledby="preview-h" className="flex flex-col gap-3">
            <ZoneHeading id="preview-h" aside={<span className="font-mono text-[12px] text-muted">{previewMeta}</span>}>
              {t('app.write.preview')}
            </ZoneHeading>
            {preview}
          </section>

          {!post && (
            <div className="app-sticky-write fixed inset-x-0 z-20 bg-[linear-gradient(180deg,rgba(243,238,228,0)_0%,var(--color-paper)_30%)] px-4 pt-4">
              <RollButton full onClick={writeOrRefine} loading={generating} disabled={writeDisabled}>
                {writeLabel}
              </RollButton>
            </div>
          )}
        </main>
      )}
    </>
  )
}
