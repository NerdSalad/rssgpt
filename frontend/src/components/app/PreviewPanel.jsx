import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import * as api from '../../api'
import { charCount, cx, Icons, PLATFORM_BRAND, PLATFORM_LIMITS, PlatformLogo, PostCard, RollButton } from '../sb'
import useCopy, { postText, shareTarget, withoutHashtags } from './useCopy'
import HashtagEditor from './HashtagEditor.jsx'
import PostImagePanel from './PostImagePanel.jsx'
import SlideCarousel from './SlideCarousel.jsx'
import usePostImage from './usePostImage'
import { downloadFile, SHARE_PLATFORMS } from '../../utils/shareImage'
import { cardThumbs } from '../../utils/cardThumbs'
import { useAuth } from '../../auth/AuthContext.jsx'
import { savedCardWho, savedPhoto, saveCardWho, savePhoto } from '../../utils/photoStore'
import { savedCardChoice, saveCardChoice } from '../../data/bjpLeaders'

function Skeleton({ label }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="flex flex-col gap-4 rounded-[18px] border-[1.5px] border-ink bg-card p-6 shadow-[6px_6px_0_var(--color-ink)]"
    >
      <div className="app-progress h-1 rounded-full bg-paper-2" />
      <div className="app-shimmer flex items-center gap-3">
        <span className="size-11 rounded-full bg-paper-2" />
        <span className="flex flex-1 flex-col gap-2">
          <span className="h-3.5 w-1/3 rounded-full bg-paper-2" />
          <span className="h-3 w-1/4 rounded-full bg-paper-2" />
        </span>
      </div>
      <div className="app-shimmer flex flex-col gap-3">
        {[96, 100, 88, 70].map((w, i) => <span key={i} className="h-4 rounded-full bg-paper-2" style={{ width: `${w}%` }} />)}
      </div>
      <span className="font-mono text-[12px] text-muted">{label}</span>
    </div>
  )
}

/** While a narrative is written: the image card's place, so the writer waits on the image, not the text. */
function ImageSkeleton({ label }) {
  return (
    <div role="status" aria-label={label} className="mx-auto flex w-full flex-col gap-3 sm:w-[88%]">
      <div
        className="relative grid w-full place-items-center overflow-hidden rounded-[18px] border-[1.5px] border-ink bg-ink text-paper shadow-[6px_6px_0_var(--color-ink)]"
        style={{ aspectRatio: '4 / 5' }}
      >
        <span className="flex flex-col items-center gap-3">
          <Icons.Refresh size={28} className="animate-spin" />
          <span className="font-mono text-[13px] text-[#E8DFD2]">{label}</span>
        </span>
      </div>
    </div>
  )
}

const iconBtn =
  'grid size-14 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-transparent text-ink transition-colors duration-300 hover:bg-paper-2 disabled:opacity-50'

/**
 * Preview zone: skeleton while generating, the post with its arrival
 * animation, a button per platform, copy, regenerate and refine.
 */
export default function PreviewPanel({
  post, platform, generating, refining, error, notice, animateKey, name,
  // The opposition party the story is about ('congress' or 'samajwadi'), or '' for the party's own news.
  against = '',
  // Who spoke (in Hindi) on that story, named on the claim's label.
  speaker = '',
  onShared, onRegenerate, onRefine, onToggleVersion,
  onNextAngle, onHashtags, tagsSaving = false, tagsError = '', role = '', onImageMode, actionsEl = null,
  // Bumped by the page's "Text narrative" button (top right) to leave the image for the words.
  exitImage = 0,
  // Bumped when a narrative has just been written: it opens as its image.
  openImage = 0,
  // Whether the page was showing the image: kept when the panel is made again (phone and desktop layouts swap).
  imageOpen = false,
}) {
  const { t } = useTranslation()
  const [copied, copy] = useCopy()
  const [instruction, setInstruction] = useState('')
  // The post in the other language, kept per post so switching back is free.
  const [translations, setTranslations] = useState({})
  const [showTranslated, setShowTranslated] = useState(null)
  const [translating, setTranslating] = useState(false)
  const [translateError, setTranslateError] = useState('')

  const target = post?.language === 'en' ? 'hi' : 'en'
  const tKey = post ? `${post.id}:${post.fullText?.length}:${target}` : ''
  const translated = translations[tKey]
  const showing = Boolean(post && translated && showTranslated === tKey)
  const viewed = showing ? { ...post, ...translated } : post
  // Reddit takes no hashtags: picking it drops them from what is shown and sent.
  const shown = viewed && platform === 'reddit' ? withoutHashtags(viewed) : viewed

  const busy = generating || refining || translating
  const text = shown ? postText(shown) : ''
  const posted = post?.status === 'posted'
  // Refine as often as wanted, until the post is out.
  const canRefine = post && !posted
  // A post from sir's topic flow: the next post is written from the story's
  // next narrative frame, and its hashtags can be edited.
  const frame = post?.topicFrame
  // A topic post: written from narrative frames, or (the BJP's, sir's Prompt 2) from its card's note in two pages.
  const topic = Boolean(frame || post?.pages)

  // "Make an image": the post shown as its image card in place of the text,
  // with the image's options below it. A Sangh post gets the Sangh's card.
  const [imageFor, setImageFor] = useState(imageOpen && post ? post.id : null)
  const [look, setLook] = useState('dark')
  const imageMode = Boolean(post && imageFor === post.id)
  // The page hides the story and the platform while the image is shown.
  useEffect(() => { onImageMode?.(imageMode) }, [imageMode, onImageMode])
  // Only a new press leaves the image: a remount (the page switching between its phone and desktop
  // layouts) must not replay an old one.
  const seenExit = useRef(exitImage)
  useEffect(() => {
    if (exitImage === seenExit.current) return
    seenExit.current = exitImage
    setImageFor(null)
  }, [exitImage])
  // A freshly written narrative opens as its image (once drawn it is sent to the team's monitor, as "Make an image" does).
  const seenOpen = useRef(openImage)
  const openPending = useRef(false)
  useLayoutEffect(() => {
    if (!openImage || generating || refining || translating || !post || seenOpen.current === openImage) return
    seenOpen.current = openImage
    openPending.current = true
    setImageFor(post.id)
  }, [openImage, generating, refining, translating, post])
  // The writer's own photo on the Sangh's card, kept on this device.
  const { user } = useAuth()
  const [photo, setPhotoState] = useState(() => savedPhoto(user?.id))
  const setPhoto = (v) => {
    savePhoto(user?.id, v)
    setPhotoState(v)
  }
  // The name and role on the card: the account's, or what the writer types.
  const [who, setWhoState] = useState(() => savedCardWho(user?.id))
  const setWho = (patch) => {
    const next = { ...who, ...patch }
    saveCardWho(user?.id, next)
    setWhoState(next)
  }
  const cardName = who.name ?? name ?? ''
  const cardRole = who.role ?? role ?? ''
  // The BJP card's template and leaders, kept on this device.
  const [bjpChoice, setBjpState] = useState(savedCardChoice)
  const setBjpChoice = (v) => {
    saveCardChoice(v)
    setBjpState(v)
  }
  const sanghPost = Boolean(post?.sangh)
  // A story about the opposition has its own card (the writer's template choice is kept for the party's news).
  const bjpCard = against ? { ...bjpChoice, template: 'attack' } : bjpChoice
  // That card can show the other party's claim over the BJP's answer; on by default, when the post gave the claim.
  const [claimOn, setClaimOnState] = useState(() => {
    try { return localStorage.getItem('rssgpt.claimCard') !== 'off' } catch { return true }
  })
  const setClaimOn = (v) => {
    try { localStorage.setItem('rssgpt.claimCard', v ? 'on' : 'off') } catch { /* this visit only */ }
    setClaimOnState(v)
  }
  const hasClaim = Boolean(against && shown?.imageCard?.claim)
  // The Sangh card's layout: Akhand Bharat and the dhwaj, or Shri Ram before the sun.
  const [sanghTpl, setSanghTplState] = useState(() => {
    try { return ['ram', 'symbols'].includes(localStorage.getItem('rssgpt.sanghCard')) ? 'ram' : 'classic' } catch { return 'classic' }
  })
  const setSanghTpl = (v) => {
    try { localStorage.setItem('rssgpt.sanghCard', v) } catch { /* this visit only */ }
    setSanghTplState(v)
  }
  // Every card is Instagram's tall 4:5 (1080 x 1350). By default the post goes out as the headline card
  // plus its words on one or more calm slides, not one crowded image.
  const format = 'portrait'
  const [slides, setSlidesState] = useState(() => {
    try { return localStorage.getItem('rssgpt.slides') !== 'one' } catch { return true }
  })
  const setSlides = (v) => {
    try { localStorage.setItem('rssgpt.slides', v ? 'more' : 'one') } catch { /* this visit only */ }
    setSlidesState(v)
  }
  // The BJP's post always goes out as two images, the headline card and one slide of its words
  // (no switch); the Sangh's has the switch.
  const slidesOn = sanghPost ? slides : true
  const image = usePostImage({
    active: imageMode, post: shown, look, author: cardName.trim(), role: cardRole.trim(),
    handles: sanghPost ? null : { x: who.x || '', facebook: who.facebook || '', instagram: who.instagram || '' },
    // No photo by default: the card shows where one goes until it is added.
    photo,
    bjp: sanghPost ? null : bjpCard,
    against,
    split: hasClaim && claimOn,
    speaker,
    sanghTemplate: sanghTpl,
    format,
    slides: slidesOn,
  })
  // What the writer does with the card goes to the team's activity log.
  // "Make an image" sends small previews of the card (and its slides if shown), so the team's monitor shows
  // the real image; the same cards sent again are not uploaded again.
  const lastPreview = useRef('')
  const trackImage = async (action, extra = {}) => {
    const event = {
      action, postId: post?.id, look, party: sanghPost ? 'sangh' : 'bjp', template: sanghPost ? sanghTpl : ['banner', 'stage', 'attack'].includes(bjpCard.template) ? `bjp-${bjpCard.template}` : 'bjp', ...extra,
    }
    if (action === 'open') {
      const images = await cardThumbs([image.file, ...(slidesOn ? image.pages : []).map((p) => p.file)])
      const key = `${post?.id}|${images.map((t) => t.length + t.slice(200, 240)).join('|')}`
      if (images.length && key !== lastPreview.current) {
        lastPreview.current = key
        event.images = images
      }
    }
    api.trackImage(event)
  }
  // The card in view when it opens: the page scrolls to it.
  const previewRef = useRef(null)
  // After the page has laid itself out again (the story steps aside as the
  // image opens).
  useEffect(() => {
    if (!imageMode) return undefined
    // The window alone scrolls, its top just under the header (68 px); once
    // more a moment later if the story stepping aside moved it.
    const go = (smooth) => {
      const el = previewRef.current
      if (!el) return
      const off = el.getBoundingClientRect().top - 80
      if (Math.abs(off) > 4) window.scrollTo({ top: window.scrollY + off, behavior: smooth ? 'smooth' : 'auto' })
    }
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => go(true)) })
    const again = setTimeout(() => go(false), 450)
    return () => { cancelAnimationFrame(raf); clearTimeout(again) }
  }, [imageMode])

  // A round download button on the poster itself, saving the image in view (Instagram's 1080 size). A tap on
  // the poster hides it (see-through) and a tap again brings it back.
  const [dlShown, setDlShown] = useState(true)
  const [dlBusy, setDlBusy] = useState(false)
  const saveOne = async (get) => {
    if (dlBusy) return
    setDlBusy(true)
    try {
      const f = await get()
      if (f) { downloadFile(f); trackImage('download', { size: 'insta' }) }
    } finally {
      setDlBusy(false)
    }
  }
  const withDownload = (node, get, ready = true) => (
    <div className="relative cursor-pointer" onClick={() => setDlShown((v) => !v)}>
      {node}
      <button
        type="button"
        aria-label={t('app.image.downloadThis')}
        title={t('app.image.downloadThis')}
        disabled={!dlShown || !ready || dlBusy}
        aria-hidden={!dlShown}
        tabIndex={dlShown ? 0 : -1}
        onClick={(e) => { e.stopPropagation(); saveOne(get) }}
        className={cx('absolute right-2.5 bottom-2.5 grid size-10 place-items-center rounded-full border-[1.5px] border-ink bg-paper/95 text-ink shadow-[2px_2px_0_var(--color-ink)] transition-opacity duration-200 hover:bg-saffron-tint disabled:opacity-60', !dlShown && 'pointer-events-none opacity-0!')}
      >
        {dlBusy ? <span className="sb-spin block size-4 rounded-full border-2 border-current border-r-transparent" /> : <Icons.Download size={20} />}
      </button>
    </div>
  )

  // The open event goes out once the card is drawn (at the click it is still blank), or after 12 s if
  // drawing is slow or fails: the open still counts, without a picture.
  useEffect(() => {
    if (!imageMode || !openPending.current) return undefined
    const send = () => {
      if (!openPending.current) return
      openPending.current = false
      trackImage('open')
    }
    if (image.file && !image.pagesBusy) {
      send()
      return undefined
    }
    const timer = setTimeout(send, 12000)
    return () => clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- trackImage reads the current card
  }, [imageMode, image.file, image.pagesBusy])


  const [pasteMsg, setPasteMsg] = useState('')
  // One button per platform, under the finished post: each opens that
  // platform with the post in it (the post is no longer written for one).
  const shareTo = (p) => {
    const name = t(`common.platforms.${p}`)
    // Reddit takes no hashtags.
    const body = postText(p === 'reddit' && viewed ? withoutHashtags(viewed) : shown)
    setPasteMsg('')
    const limit = PLATFORM_LIMITS[p]
    if (limit && charCount(body) > limit) {
      // Over X's 280 its composer fails to load: it opens with the start of
      // the post, and the whole post is on the clipboard.
      copy(body)
      // A two page post opens with its first page (the couplet, the hook, the hashtags): whole, not cut
      // in the middle of a pointer. Any other post opens with its start.
      const pageOne = post?.pages && !showing
        ? [viewed.headline, post.pages.hook, (viewed.tags || []).join(' ')].filter(Boolean).join('\n\n')
        : ''
      const cut = pageOne && charCount(pageOne) <= limit
        ? pageOne
        : `${[...body].slice(0, limit - 12).join('').replace(/\s+\S*$/, '')}…`
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(cut)}`, '_blank', 'noopener,noreferrer')
      setPasteMsg(t('app.write.tooLongOpened', { platform: name, limit }))
      onShared?.(post)
      return
    }
    const target = shareTarget(p, body)
    if (!target) return
    if (target.copy) {
      copy(body)
      setPasteMsg(t('app.write.pasteIn', { platform: name }))
    }
    window.open(target.url, '_blank', 'noopener,noreferrer')
    onShared?.(post)
  }

  const toggleTranslation = async () => {
    setTranslateError('')
    if (showing) {
      setShowTranslated(null)
      return
    }
    if (translated) {
      setShowTranslated(tKey)
      return
    }
    setTranslating(true)
    try {
      const res = await api.translatePost(post.id, target)
      setTranslations((m) => ({ ...m, [tKey]: res }))
      setShowTranslated(tKey)
    } catch {
      setTranslateError(t('app.write.translateFailed'))
    } finally {
      setTranslating(false)
    }
  }

  const submitRefine = (e) => {
    e.preventDefault()
    const v = instruction.trim()
    if (!v || !canRefine || busy) return
    onRefine(v)
    setInstruction('')
  }

  // What can be done with the post (share, copy, image, translate, refine):
  // under it, or in `actionsEl` (the page's right column on a desktop).
  const actions = (
    <>
      {post && imageMode && (
        <PostImagePanel
          file={image.file} download={image.download} text={text} look={look} onLook={setLook} onTrack={trackImage}
          slides={sanghPost ? { on: slides, set: setSlides } : { on: true, fixed: true }} pages={image.pages} pagesBusy={image.pagesBusy} downloadAll={image.downloadAll}
          photo={{ value: photo, set: setPhoto }}
          who={{ name: cardName, role: cardRole, x: who.x, facebook: who.facebook, instagram: who.instagram, handles: !post.sangh, set: setWho, reset: () => setWho({ name: null, role: null }), changed: who.name !== null || who.role !== null }}
          bjp={post.sangh ? null : { value: bjpCard, set: (v) => setBjpChoice(against ? { ...v, template: bjpChoice.template } : v), against, claim: hasClaim ? { on: claimOn, set: setClaimOn } : null }}
          sangh={post.sangh ? { value: sanghTpl, set: setSanghTpl } : null}
        />
      )}

      {post && !imageMode && (
        <>
          <div className="flex flex-col gap-2">
            <span className="text-[14px] font-semibold text-ink-2">{t('app.write.shareOn')}</span>
            <div className="grid grid-cols-2 gap-2.5">
              {SHARE_PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => shareTo(p)}
                  disabled={busy}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-bold text-white transition hover:brightness-110 disabled:opacity-50"
                  style={{ background: PLATFORM_BRAND[p]?.bg }}
                >
                  <PlatformLogo platform={p} size={18} />
                  {t(`common.platforms.${p}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button" onClick={() => copy(text)} disabled={busy}
              className="inline-flex min-h-14 min-w-0 flex-[1_1_200px] items-center justify-center gap-2.5 rounded-full border-[1.5px] border-ink px-5 text-[17px] font-semibold text-ink transition-colors duration-300 hover:bg-paper-2 disabled:opacity-50"
            >
              {copied ? <Icons.Check size={20} className="sb-otp-pop" /> : <Icons.Copy size={20} />}
              {copied ? t('app.write.copied') : t('app.write.copy')}
            </button>
            {/* Beside Copy: just the icon on a phone (the label is its tooltip and screen-reader name), the words from 640px up. */}
            <button
              type="button"
              onClick={toggleTranslation}
              disabled={busy}
              aria-pressed={showing}
              aria-label={showing ? t('app.write.showOriginal') : t(`app.write.translateTo.${target}`)}
              title={showing ? t('app.write.showOriginal') : t(`app.write.translateTo.${target}`)}
              className={cx(iconBtn, 'gap-2 sm:inline-flex sm:w-auto sm:items-center sm:justify-center sm:px-5 sm:text-[16px] sm:font-semibold', showing && 'bg-ink text-paper hover:bg-ink')}
            >
              <Icons.Translate size={20} />
              <span className="hidden sm:inline">{showing ? t('app.write.showOriginal') : t(`app.write.translateTo.${target}`)}</span>
            </button>
            <button type="button" aria-label={t('app.write.regen')} title={t('app.write.regen')} onClick={topic ? onNextAngle : onRegenerate} disabled={busy || (!topic && !canRefine)} className={iconBtn}>
              <Icons.Refresh size={20} />
            </button>
            <span className="sr-only-sb" aria-live="polite">{copied ? t('app.write.copied') : ''}</span>
          </div>


          {posted ? (
            <p className="m-0 text-[14px] text-muted">{t('app.write.postedNote')}</p>
          ) : post.hasOtherVersion ? (
            <div className="flex flex-wrap items-center gap-3">
              <RollButton variant="secondary" size="sm" arrow={false} onClick={onToggleVersion} disabled={busy}>
                {t('app.write.switchVersion')}
              </RollButton>
            </div>
          ) : null}

          {frame && (
            <div className="flex flex-col gap-3 rounded-[18px] border-[1.5px] border-ink bg-paper-2 p-4 sm:p-5">
              <p className="m-0 font-mono text-[12px] tracking-[.08em] text-muted uppercase">
                {t('app.angle.now', { n: frame.index, of: frame.of })}
              </p>
              <p className="m-0 font-serif text-[16px] leading-relaxed text-ink">{frame.text}</p>
              <RollButton onClick={onNextAngle} disabled={busy} className="self-start">
                {t('app.angle.button')}
              </RollButton>
              <p className="m-0 text-[13px] text-muted">{t('app.angle.loop')}</p>
            </div>
          )}

          <form
            hidden={!canRefine || topic}
            onSubmit={submitRefine}
            className="flex min-h-14 items-center gap-2.5 rounded-full border-[1.5px] border-ink bg-card py-1.5 pr-1.5 pl-5 focus-within:border-saffron focus-within:shadow-[0_0_0_4px_var(--color-saffron-tint)]"
          >
            <label htmlFor="app-refine" className="sr-only-sb">{t('app.write.refineLabel')}</label>
            <input
              id="app-refine"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder={t('app.write.refinePh')}
              disabled={busy}
              className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-muted focus-visible:outline-none"
            />
            <button
              type="submit"
              aria-label={t('app.write.send')}
              disabled={busy || !instruction.trim()}
              className={cx('grid size-11 shrink-0 place-items-center rounded-full bg-saffron text-ink transition-opacity', (busy || !instruction.trim()) && 'opacity-50')}
            >
              <Icons.Send size={18} className="-rotate-90" />
            </button>
          </form>
        </>
      )}
    </>
  )

  return (
    <div className="flex flex-col gap-4">
      {(error || translateError) && (
        <p role="alert" className="m-0 rounded-2xl border-[1.5px] border-critical bg-card px-4 py-3 text-[15px] font-medium text-critical">
          {error || translateError}
        </p>
      )}
      {(notice || pasteMsg) && !error && (
        <p role="status" className="m-0 rounded-2xl bg-saffron-tint px-4 py-3 text-[15px] font-medium text-ink">{pasteMsg || notice}</p>
      )}

      {generating ? (
        <ImageSkeleton label={t('app.image.making')} />
      ) : busy ? (
        <Skeleton label={t(translating ? 'app.write.translating' : 'app.write.generating')} />
      ) : imageMode ? (
        <>
        {/* The card and its slides side by side (swipe or the arrows), the column's width on a phone, a little less (88%) on a wider screen. */}
        <SlideCarousel
          className="mx-auto w-full sm:w-[88%]"
          slides={[
            {
              key: 'card',
              label: t('app.image.slideHeadline'),
              ref: previewRef,
              node: withDownload(
                <div
                  className="relative w-full scroll-mt-[80px] overflow-hidden rounded-[18px] border-[1.5px] border-ink bg-ink shadow-[6px_6px_0_var(--color-ink)]"
                  style={{ aspectRatio: '4 / 5' }}
                >
                  <canvas ref={image.canvasRef} aria-label={t('app.image.preview')} className="block h-full w-full" />
                  {!image.file && (
                    <div className="absolute inset-0 grid place-items-center text-paper">
                      <Icons.Refresh size={24} className="animate-spin" />
                    </div>
                  )}
                </div>,
              () => image.download('insta'),
              Boolean(image.file),
              ),
            },
            ...(slidesOn ? image.pages : []).map((p, i) => ({
              key: p.url,
              label: image.pages.length > 1 ? t('app.image.slideDetailN', { n: i + 1 }) : t('app.image.slideDetail'),
              node: withDownload(
                <img
                  src={p.url}
                  alt={t('app.image.slideAlt', { n: i + 2 })}
                  className="block w-full rounded-[18px] border-[1.5px] border-ink bg-ink shadow-[6px_6px_0_var(--color-ink)]"
                  style={{ aspectRatio: '4 / 5' }}
                />,
                async () => p.file,
              ),
            })),
          ]}
        >
          {/* The next post on this story without leaving the image: its next angle, or (a two page post, which has none) a fresh draft. */}
          {topic && (
            <button type="button" onClick={onNextAngle} className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-ink bg-saffron-tint px-4 text-[15px] font-semibold text-ink hover:bg-paper-2">
              <Icons.Refresh size={18} />
              {frame ? t('app.angle.button') : t('app.write.regen')}
            </button>
          )}
        </SlideCarousel>
        </>
      ) : post ? (
        <div className="flex flex-col gap-2">
          <PostCard
            key={animateKey}
            animateKey={animateKey}
            platform={platform}
            headline={shown.headline}
            text={shown.text}
            fullText={shown.fullText}
            tags={shown.tags}
            sources={post.sources}
            name={name}
            className="border-[1.5px]! border-ink! shadow-[6px_6px_0_var(--color-ink)]"
          />
          {/* The hashtags are edited right under the narrative they end. */}
          {(topic || sanghPost) && !showing && !posted && (
            <div className="mt-3">
              <HashtagEditor tags={post.tags || []} onChange={onHashtags} suggestions={post.tagSuggestions} saving={tagsSaving} error={tagsError} />
            </div>
          )}
        </div>
      ) : null}

      {actionsEl ? createPortal(<div className="flex flex-col gap-4">{actions}</div>, actionsEl) : actions}
    </div>
  )
}
