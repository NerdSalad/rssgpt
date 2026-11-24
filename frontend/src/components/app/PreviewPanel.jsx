import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../../api'
import { charCount, cx, Icons, PLATFORM_LIMITS, PostCard, RollButton } from '../sb'
import useCopy, { postText, shareTarget, withoutHashtags } from './useCopy'
import { noCopy } from './GuestLock.jsx'
import HashtagEditor from './HashtagEditor.jsx'
import PostImagePanel from './PostImagePanel.jsx'
import usePostImage from './usePostImage'
import { useAuth } from '../../auth/AuthContext.jsx'
import { savedPhoto, savePhoto } from '../../utils/photoStore'
import { savedCardChoice, saveCardChoice } from '../../data/bjpLeaders'

// The photo a guest's Sangh card shows until it adds its own: Kalpik Singh
// ji as a sadhu (the team's image, background removed).
const GUEST_PHOTO = '/post-card/leaders/guest-sangh.webp'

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

const iconBtn =
  'grid size-14 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-transparent text-ink transition-colors duration-300 hover:bg-paper-2 disabled:opacity-50'

/**
 * Preview zone: skeleton while generating, the post with its arrival
 * animation, the platform action, copy, regenerate and refine.
 */
export default function PreviewPanel({
  post, platform, generating, refining, error, notice, animateKey, name,
  canPublish = true, publishLimitText, onShared, onRegenerate, onRefine, onToggleVersion, guest = false,
  onNextAngle, onHashtags, tagsSaving = false, tagsError = '', role = '', onImageMode,
}) {
  const { t } = useTranslation()
  const [copied, copy] = useCopy()
  const [instruction, setInstruction] = useState('')
  const [gateMsg, setGateMsg] = useState('')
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

  // "Make an image": the post shown as its image card in place of the text,
  // with the image's options below it. A Sangh post gets the Sangh's card.
  const [imageFor, setImageFor] = useState(null)
  const [look, setLook] = useState('dark')
  const imageMode = Boolean(post && imageFor === post.id)
  // The page hides the story and the platform while the image is shown.
  useEffect(() => { onImageMode?.(imageMode) }, [imageMode, onImageMode])
  // The writer's own photo on the Sangh's card, kept on this device.
  const { user } = useAuth()
  const [photo, setPhotoState] = useState(() => savedPhoto(user?.id))
  const setPhoto = (v) => {
    savePhoto(user?.id, v)
    setPhotoState(v)
  }
  // The BJP card's template and leaders, kept on this device.
  const [bjpChoice, setBjpState] = useState(savedCardChoice)
  const setBjpChoice = (v) => {
    saveCardChoice(v)
    setBjpState(v)
  }
  const sanghPost = Boolean(post?.sangh)
  const image = usePostImage({
    active: imageMode, post: shown, look, author: name, role,
    // Kalpik ji's photo stands in for a guest on the Sangh's card only.
    photo: photo || (guest && sanghPost ? GUEST_PHOTO : ''),
    bjp: sanghPost ? null : bjpChoice,
  })

  const imageButton = post && (
    <button
      type="button"
      onClick={() => setImageFor(post.id)}
      disabled={busy}
      className="inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full border-[1.5px] border-ink bg-ink px-5 text-[17px] font-semibold text-paper transition-colors duration-300 hover:bg-saffron-deep disabled:opacity-50"
    >
      <Icons.Image size={20} />
      {t('app.image.make')}
    </button>
  )

  const [pasteMsg, setPasteMsg] = useState('')
  const mainAction = () => {
    const target = shareTarget(platform, text)
    setPasteMsg('')
    // A post written for another platform can be far over this one's limit
    // (a 1,152 character Reddit post sent to X): X's composer then fails to
    // load at all. Say so instead of opening a broken page.
    const limit = PLATFORM_LIMITS[platform]
    if (target && limit && charCount(text) > limit) {
      setGateMsg(t('app.write.tooLong', { n: charCount(text), limit, platform: t(`common.platforms.${platform}`) }))
      return
    }
    if (target) {
      // Sharing publishes, and publishing is what the daily limit counts.
      if (!posted && !canPublish) {
        setGateMsg(publishLimitText)
        return
      }
      setGateMsg('')
      if (target.copy) {
        copy(text)
        setPasteMsg(t('app.write.pasteIn', { platform: t(`common.platforms.${platform}`) }))
      }
      window.open(target.url, '_blank', 'noopener,noreferrer')
      onShared?.(post)
    } else {
      copy(text)
    }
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

  return (
    <div className="flex flex-col gap-4">
      {(error || gateMsg || translateError) && (
        <p role="alert" className="m-0 rounded-2xl border-[1.5px] border-critical bg-card px-4 py-3 text-[15px] font-medium text-critical">
          {error || gateMsg || translateError}
        </p>
      )}
      {(notice || pasteMsg) && !error && (
        <p role="status" className="m-0 rounded-2xl bg-saffron-tint px-4 py-3 text-[15px] font-medium text-ink">{pasteMsg || notice}</p>
      )}

      {busy ? (
        <Skeleton label={t(translating ? 'app.write.translating' : 'app.write.generating')} />
      ) : imageMode ? (
        <div className="relative aspect-square w-full overflow-hidden rounded-[18px] border-[1.5px] border-ink bg-ink shadow-[6px_6px_0_var(--color-ink)]">
          <canvas ref={image.canvasRef} aria-label={t('app.image.preview')} className="block h-full w-full" />
          {!image.file && (
            <div className="absolute inset-0 grid place-items-center text-paper">
              <Icons.Refresh size={24} className="animate-spin" />
            </div>
          )}
        </div>
      ) : post ? (
        <div className="flex flex-col gap-2" {...(guest ? noCopy : {})}>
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
          {post.platform && post.platform !== platform && (
            <p className="m-0 text-[14px] text-muted">
              {t('app.write.platformChanged', { platform: t(`common.platforms.${post.platform}`) })}
            </p>
          )}
        </div>
      ) : (
        <div className="grid min-h-60 place-items-center rounded-[18px] border-[1.5px] border-dashed border-line p-8 text-center text-[16px] text-muted">
          <p className="m-0 max-w-xs">{t('app.write.previewEmpty')}</p>
        </div>
      )}

      {post && guest && !busy && !imageMode && imageButton}

      {post && imageMode && (
        <PostImagePanel
          file={image.file} text={text} look={look} onLook={setLook} onBack={() => setImageFor(null)}
          photo={{ value: photo, set: setPhoto }}
          bjp={post.sangh ? null : { value: bjpChoice, set: setBjpChoice }}
        />
      )}

      {post && !guest && !imageMode && (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <RollButton onClick={mainAction} disabled={busy} className="min-w-0 flex-[1_1_200px]">
              {!shareTarget(platform, '') && copied ? t('app.write.copied') : t(`app.write.postTo.${platform}`)}
            </RollButton>
            <button type="button" aria-label={copied ? t('app.write.copied') : t('app.write.copy')} title={t('app.write.copy')} onClick={() => copy(text)} disabled={busy} className={iconBtn}>
              {copied ? <Icons.Check size={20} /> : <Icons.Copy size={20} />}
            </button>
            <button type="button" aria-label={t('app.write.regen')} title={t('app.write.regen')} onClick={frame ? onNextAngle : onRegenerate} disabled={busy || (!frame && !canRefine)} className={iconBtn}>
              <Icons.Refresh size={20} />
            </button>
            <span className="sr-only-sb" aria-live="polite">{copied ? t('app.write.copied') : ''}</span>
          </div>

          {imageButton}

          <button
            type="button"
            onClick={toggleTranslation}
            disabled={busy}
            aria-pressed={showing}
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border-[1.5px] border-ink px-4 text-[15px] font-semibold text-ink transition-colors duration-300 hover:bg-paper-2 disabled:opacity-50"
          >
            <Icons.Translate size={18} />
            {showing ? t('app.write.showOriginal') : t(`app.write.translateTo.${target}`)}
          </button>

          {posted ? (
            <p className="m-0 text-[14px] text-muted">{t('app.write.postedNote')}</p>
          ) : post.hasOtherVersion ? (
            <div className="flex flex-wrap items-center gap-3">
              <RollButton variant="secondary" size="sm" arrow={false} onClick={onToggleVersion} disabled={busy}>
                {t('app.write.switchVersion')}
              </RollButton>
            </div>
          ) : null}

          {frame && !showing && !posted && (
            <HashtagEditor tags={post.tags || []} onChange={onHashtags} suggestions={post.tagSuggestions} saving={tagsSaving} error={tagsError} />
          )}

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
            hidden={!canRefine || Boolean(frame)}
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
    </div>
  )
}
