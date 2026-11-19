import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import * as api from '../api'
import { cx, Icons, PillGroup, RollButton } from '../components/sb'
import Popover, { menuItemCls } from '../components/app/Popover.jsx'
import useCopy, { postText, shareTarget, withoutHashtags } from '../components/app/useCopy.js'
import { noCopy, useGuestSignUp } from '../components/app/GuestLock.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { charCount, PLATFORM_LIMITS } from '../components/sb'
import './app.css'

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

function groupByDay(posts, lang, t) {
  const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })
  const now = new Date()
  const today = dayKey(now)
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  const groups = []
  for (const p of posts) {
    const d = new Date(p.createdAt)
    const key = dayKey(d)
    let g = groups[groups.length - 1]
    if (!g || g.key !== key) {
      const label = key === today ? t('app.posts.today') : key === yesterday ? t('app.posts.yesterday') : fmt.format(d)
      g = { key, label, posts: [] }
      groups.push(g)
    }
    g.posts.push(p)
  }
  return groups
}

function PostItem({ post, lang, onChange, onDelete }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [copied, copy] = useCopy()
  const { user } = useAuth()
  const guest = Boolean(user?.isGuest)
  const guestSignUp = useGuestSignUp()
  const [confirming, setConfirming] = useState(false)
  // Reddit takes no hashtags.
  const text = postText(post.platform === 'reddit' ? withoutHashtags(post) : post)
  const limit = PLATFORM_LIMITS[post.platform]
  // Too long for the platform's composer (X fails to load): copy instead.
  const target = limit && charCount(text) > limit ? null : shareTarget(post.platform, text)
  const url = target?.url
  const time = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(post.createdAt))
  const posted = post.status === 'posted'

  const main = () => {
    if (url) {
      // Facebook can't be prefilled: the text goes on the clipboard to paste.
      if (target.copy) copy(text)
      window.open(url, '_blank', 'noopener,noreferrer')
      if (!posted) api.updatePost(post.id, { status: 'posted' }).then(onChange).catch(() => {})
    } else {
      copy(text)
    }
  }

  // The whole card opens the post on its story's page, as AmbedkarGPT does.
  const open = () => {
    // The platform comes from the post itself once it is fetched.
    const q = new URLSearchParams()
    if (post.storyId) q.set('story', post.storyId)
    q.set('post', post.id)
    navigate(`/write?${q}`)
  }

  const regenerate = () => {
    const q = new URLSearchParams({ platform: post.platform })
    if (post.storyId) q.set('story', post.storyId)
    if (post.voice) q.set('voice', post.voice)
    if (post.issue) q.set('issue', post.issue)
    navigate(`/write?${q}`)
  }

  return (
    <article className="feed-card relative flex flex-col gap-3 overflow-hidden rounded-[22px] border-[1.5px] border-line bg-card p-4 sm:p-5" style={{ '--cat': '#E2611C', '--cat-deep': '#A23D0A' }}>
      <span aria-hidden="true" className="feed-bar absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,#E2611C,#F5A524)]" />
      <div className="flex items-center gap-2 pt-1">
        <span className="inline-flex min-h-[26px] items-center rounded-full bg-ink px-2.5 text-[12px] font-semibold text-paper">
          {t(`common.platforms.${post.platform}`)}
        </span>
        <span
          className={cx(
            'inline-flex min-h-[26px] items-center rounded-full px-2.5 text-[12px] font-semibold',
            posted ? 'bg-[#DDEDE2] text-[#1F6B42]' : 'bg-paper-2 text-ink-2',
          )}
        >
          {posted ? t('app.posts.posted') : t('app.posts.draft')}
        </span>
        <span className="ml-auto font-mono text-[12px] text-muted">{time}</span>
      </div>

      {/* A preview: the headline or couplet, four lines of the post, the hashtags. The card opens it all. */}
      <button
        type="button"
        onClick={open}
        aria-label={t('app.posts.open')}
        className="flex flex-col gap-2 text-left after:absolute after:inset-0 after:content-['']"
        {...(guest ? noCopy : {})}
      >
        {post.headline && <span className="feed-hl line-clamp-2 font-serif text-[17px] leading-[1.55] font-bold whitespace-pre-line">{post.headline}</span>}
        <span className="line-clamp-4 font-serif text-[15px] leading-[1.65] text-ink-2 whitespace-pre-line">{post.text}</span>
        {post.tags?.length > 0 && <span className="truncate text-[14px] font-bold text-saffron-deep">{post.tags.join(' ')}</span>}
      </button>

      {confirming ? (
        <div role="alertdialog" aria-label={t('app.posts.confirmDelete')} className="relative z-10 mt-auto flex flex-wrap items-center gap-3 rounded-2xl bg-saffron-tint px-4 py-3">
          <span className="flex-1 text-[15px] font-medium">{t('app.posts.confirmDelete')}</span>
          <button type="button" autoFocus onClick={() => setConfirming(false)} className="min-h-11 rounded-full border-[1.5px] border-ink px-4 text-[14px] font-semibold">
            {t('app.posts.cancel')}
          </button>
          <button type="button" onClick={() => onDelete(post)} className="min-h-11 rounded-full bg-critical px-4 text-[14px] font-semibold text-card">
            {t('app.posts.delete')}
          </button>
        </div>
      ) : (
        <div className="relative z-10 mt-auto flex items-center gap-2 border-t border-line pt-2.5">
          {guest ? (
            <button type="button" onClick={guestSignUp} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-saffron px-4 text-[14px] font-semibold text-ink">
              {t('app.guest.useThis')}
            </button>
          ) : (
          <button
            type="button"
            onClick={main}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-semibold text-paper transition-transform duration-300 hover:-translate-y-0.5"
          >
            {url ? <Icons.Send size={16} /> : copied ? <Icons.Check size={16} /> : <Icons.Copy size={16} />}
            {url ? (post.platform === 'x' ? t('app.posts.post') : t('app.posts.share')) : copied ? t('app.posts.copied') : t('app.posts.copy')}
          </button>
          )}
          <span className="sr-only-sb" aria-live="polite">{copied ? t('app.posts.copied') : ''}</span>
          <button type="button" onClick={open} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-saffron-deep hover:bg-saffron-tint">
            {t('app.posts.open')} <Icons.ArrowRight size={16} />
          </button>
          <div>
            <Popover
              label={t('app.posts.more')}
              triggerClassName="grid size-11 place-items-center rounded-full border-[1.5px] border-line text-ink hover:border-ink"
              trigger={<Icons.Dots size={20} />}
            >
              {(close) => (
                <>
                  {!guest && (
                    <button type="button" role="menuitem" className={menuItemCls} onClick={() => { close(); copy(text) }}>
                      <Icons.Copy size={18} /> {t('app.posts.copy')}
                    </button>
                  )}
                  <button type="button" role="menuitem" className={menuItemCls} onClick={() => { close(); regenerate() }}>
                    <Icons.Refresh size={18} /> {t('app.posts.regenerate')}
                  </button>
                  <button type="button" role="menuitem" className={cx(menuItemCls, 'text-critical')} onClick={() => { close(); setConfirming(true) }}>
                    <Icons.Close size={18} /> {t('app.posts.delete')}
                  </button>
                </>
              )}
            </Popover>
          </div>
        </div>
      )}
    </article>
  )
}

export default function Posts() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [posts, setPosts] = useState(null)
  const [error, setError] = useState('')

  // Debounce search typing.
  useEffect(() => {
    const id = setTimeout(() => setQuery(q.trim()), 250)
    return () => clearTimeout(id)
  }, [q])

  useEffect(() => {
    let alive = true
    setError('')
    api
      .listPosts({ status, q: query || undefined })
      .then((list) => alive && setPosts([...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))))
      .catch((err) => alive && setError(err?.code === 'network' ? t('common.errors.network') : t('common.errors.generic')))
    return () => {
      alive = false
    }
  }, [status, query, t])

  const groups = useMemo(() => (posts ? groupByDay(posts, lang, t) : []), [posts, lang, t])
  const weekCount = useMemo(() => {
    if (!posts) return 0
    const since = Date.now() - 7 * 864e5
    return posts.filter((p) => new Date(p.createdAt).getTime() >= since).length
  }, [posts])

  const replace = (p) => setPosts((list) => list.map((x) => (x.id === p.id ? p : x)))
  const remove = async (p) => {
    await api.deletePost(p.id).catch(() => {})
    setPosts((list) => list.filter((x) => x.id !== p.id))
  }

  const filtered = status !== 'all' || query

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pt-6 pb-12 sm:px-10 sm:pt-8">
      <header className="flex flex-col gap-1">
        <h1 className="hd m-0 text-[clamp(48px,7vw,72px)]">{t('app.posts.title')}</h1>
        {posts && <span className="font-mono text-[12px] text-muted">{t('app.posts.weekCount', { count: weekCount })}</span>}
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-[1_1_240px]">
          <span className="sr-only-sb">{t('app.posts.search')}</span>
          <Icons.Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('app.posts.search')}
            className="h-12 w-full rounded-full border-[1.5px] border-line bg-card pr-4 pl-11 text-[16px] outline-none placeholder:text-muted focus:border-saffron focus:shadow-[0_0_0_4px_var(--color-saffron-tint)]"
          />
        </label>
        <PillGroup
          label={t('app.posts.filterLabel')}
          value={status}
          onChange={setStatus}
          options={['all', 'draft', 'posted'].map((s) => ({ value: s, label: t(`app.posts.filters.${s}`) }))}
        />
      </div>

      {error ? (
        <p role="alert" className="m-0 rounded-[18px] border-[1.5px] border-critical bg-card p-5 text-critical">{error}</p>
      ) : !posts ? (
        <p className="m-0 text-muted" role="status">{t('app.posts.loading')}</p>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-[24px] border-[1.5px] border-dashed border-line p-6 sm:p-8">
          <p className="m-0 max-w-md text-[17px] text-ink-2">{filtered ? t('app.posts.emptyFiltered') : t('app.posts.empty')}</p>
          {!filtered && <RollButton to="/write">{t('app.posts.emptyCta')}</RollButton>}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.key} aria-labelledby={`day-${g.key}`} className="flex flex-col gap-2.5">
            <h2 id={`day-${g.key}`} className="mono-label m-0 mt-1.5 text-[12px] font-semibold text-muted">{g.label}</h2>
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {g.posts.map((p) => (
                <PostItem key={p.id} post={p} lang={lang} onChange={replace} onDelete={remove} />
              ))}
            </div>
          </section>
        ))
      )}
    </main>
  )
}
