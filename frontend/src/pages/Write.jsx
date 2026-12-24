import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { track } from '../analytics/tracker.js'
import { setOverlay } from '../observability/posthog.js'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router'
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
  const { audience = 'neta', askAudience } = useOutletContext() || {}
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
  // Opened from the Issues page: back goes there, as it was left.
  const fromTopics = useLocation().state?.from === 'topics'
  const navigate = useNavigate()
  const backToFeed = useCallback(() => {
    if (fromTopics) {
      navigate(-1)
      return
    }
    setParams((p) => {
      const next = new URLSearchParams(p)
      next.delete('story')
      next.delete('post')
      return next
    })
    // The feed opens from its top, not at the scroll of the post just read.
    window.scrollTo({ top: 0 })
  }, [setParams, fromTopics, navigate])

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
  useEffect(() => {
    if (!todaysReady || postParam) return
    const draft = selectedId ? todays[selectedId] : null
    setError('')
    setPost((cur) => draft || (cur && cur.storyId === selectedId ? cur : null))
    setNotice(draft ? t('app.write.todayDraft') : '')
    // A narrative written earlier today opens as its image, as a freshly written one does.
    if (draft) setOpenImage((k) => k + 1)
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
    setDraftAside(false)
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
          setOpenImage((k) => k + 1)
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
  // While the narrative is shown as an image (or one is being written, which opens as its
  // image), the story steps aside; the "Text narrative" button over the image shows the words.
  const [imageOpen, setImageOpen] = useState(false)
  // Bumped by the header's "Text narrative" button to leave the image for the words.
  const [exitImage, setExitImage] = useState(0)
  // "Back" from the image: the story page again (the story, the voice, the write button), the draft kept aside.
  const [draftAside, setDraftAside] = useState(false)
  useEffect(() => { setDraftAside(false) }, [selectedId])
  // PostHog reports the image as a screen of its own (/write/image).
  useEffect(() => { setOverlay(imageOpen && selectedId ? 'image' : '') }, [imageOpen, selectedId])
  useEffect(() => () => setOverlay('', { silent: true }), [])
  const shownPost = draftAside ? null : post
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
  }, [remember, t])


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
    />
  )

  const storyContext = selectedId ? (
    <StoryDetail story={detail || selected} loading={!detail} compact={Boolean(shownPost) || generating} />
  ) : null

  // A story about the Congress or the Samajwadi Party gets the card made for the opposition; a post
  // of the opposition stance whose story is not at hand gets the Congress's.
  const storyTenant = (detail || selected)?.tenant
  const againstParty = post?.sangh ? '' : OPPOSITION_PARTIES.includes(storyTenant) ? storyTenant : post?.stance === 'oppose' ? 'congress' : ''

  const preview = (
    <PreviewPanel
      post={shownPost}
      platform={platform}
      generating={generating}
      refining={refining}
      error={error}
      notice={draftAside || (isDesktop && post) ? '' : notice}
      animateKey={animateKey}
      name={user?.isGuest ? t('app.guest.name') : user?.name}
      against={againstParty}
      speaker={againstParty ? (detail || selected)?.speakerHi || '' : ''}
      onShared={markShared}
      onRegenerate={regenerate}
      onRefine={refine}
      onNextAngle={generate}
      onHashtags={saveHashtags}
      onImageMode={setImageOpen}
      exitImage={exitImage}
      openImage={openImage}
      imageOpen={imageOpen}
      tagsSaving={tagsSaving}
      tagsError={tagsError}
      role={myRole}
      onToggleVersion={toggleVersion}
      actionsEl={isDesktop && shownPost ? actionsEl : null}
    />
  )

  const writeLabel = t('app.write.write')
  const writeDisabled = !selectedId || refining

  // Top left: back to the feed, always (from the image too: the text is the "Text narrative"
  // button over the image). Black with white words, saffron on hover, as the page's other buttons.
  const headBtn = 'inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-ink px-4 text-[15px] font-semibold transition-colors duration-300 sm:min-h-12 sm:px-5 sm:text-[17px]'
  // Top left, by view: the image goes back to the story page; the written narrative back to its
  // image; the story page to every narrative.
  const [backLabel, onBack] = imageOpen
    ? [t('app.image.back'), () => setDraftAside(true)]
    : shownPost && !generating
      ? [t('app.image.backToImage'), () => setOpenImage((k) => k + 1)]
      : [t(fromTopics ? 'app.topics.back' : 'app.feed.back'), backToFeed]
  const backLink = (
    <button type="button" onClick={onBack} className={cx(headBtn, 'bg-ink text-paper hover:border-saffron-deep hover:bg-saffron-deep')}>
      ← {backLabel}
    </button>
  )
  // Top right: from the image to the written narrative; otherwise the date (phone) or nothing.
  const headRight = imageOpen ? (
    <button type="button" onClick={() => setExitImage((n) => n + 1)} className={cx(headBtn, 'bg-transparent text-ink hover:bg-paper-2')}>
      {t('app.image.toText')} →
    </button>
  ) : !isDesktop && !isSangh ? (
    <span className="font-mono text-[13px] text-muted">{dateline}</span>
  ) : null
  // One row: back on the left, "Preview" in the middle, the text button (or the date) on the right.
  const headRow = (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
      <div className="justify-self-start">{backLink}</div>
      <h2 id="preview-h" className="hd m-0 text-[24px] leading-none font-semibold sm:text-[32px]">{t('app.write.preview')}</h2>
      <div className="justify-self-end">{headRight}</div>
    </div>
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
      {!isDesktop && <div className="px-4 pt-6 pb-2 sm:px-10 sm:pt-8">{headRow}</div>}

      {isDesktop ? (
        <main className="flex flex-1 flex-wrap items-start gap-6 px-10 pt-8 pb-12">
          {/* Centre: back, the Preview heading and the text button on one line, then the story and the draft, the write button under them. */}
          <section aria-labelledby="preview-h" className="flex min-w-0 flex-[1.6_1_560px] flex-col gap-4">
            {headRow}
            {!imageOpen && !generating && storyContext}
            {preview}
            {!shownPost && !generating && (
              <RollButton size="lg" full onClick={writeOrRefine} loading={generating} disabled={writeDisabled}>
                {writeLabel}
              </RollButton>
            )}
          </section>

          {/* Right: how the post is written; once it is, what to do with it. */}
          {shownPost ? (
            <section aria-labelledby="next-h" className="flex min-w-0 flex-[1_1_340px] flex-col gap-5 rounded-[24px] border-[1.5px] border-ink bg-card p-[26px]">
              <ZoneHeading id="next-h">{t('app.write.next')}</ZoneHeading>
              {notice && !error && (
                <p role="status" className="m-0 rounded-2xl bg-saffron-tint px-4 py-3 text-[15px] font-medium text-ink">{notice}</p>
              )}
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
        <main className={cx('flex flex-1 flex-col gap-4 px-4 pt-4', !shownPost && !generating ? 'pb-28' : 'pb-6')}>
          {/* The deep bottom padding only clears the sticky write button, which goes once the post is written. */}
          {/* On a phone the story box goes once the post is written: the post is what is read and shared. */}
          {!imageOpen && !generating && !shownPost && storyContext}

          {!shownPost && !generating && <section aria-label={t('app.write.voice')} className="flex flex-col gap-3">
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
            {preview}
          </section>

          {!shownPost && !generating && (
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
