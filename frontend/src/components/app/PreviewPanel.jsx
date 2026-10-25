import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cx, Icons, PostCard, RollButton } from '../sb'
import useCopy, { postText, shareUrl } from './useCopy'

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
  canPublish = true, publishLimitText, onShared, onRegenerate, onRefine, onToggleVersion,
}) {
  const { t } = useTranslation()
  const [copied, copy] = useCopy()
  const [instruction, setInstruction] = useState('')
  const [gateMsg, setGateMsg] = useState('')

  const busy = generating || refining
  const text = post ? postText(post) : ''
  const posted = post?.status === 'posted'
  // One refinement per post, and none once it's out.
  const canRefine = post && !post.refined && !posted

  const mainAction = () => {
    const url = shareUrl(platform, text)
    if (url) {
      // Sharing publishes, and publishing is what the daily limit counts.
      if (!posted && !canPublish) {
        setGateMsg(publishLimitText)
        return
      }
      setGateMsg('')
      window.open(url, '_blank', 'noopener,noreferrer')
      onShared?.(post)
    } else {
      copy(text)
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
      {(error || gateMsg) && (
        <p role="alert" className="m-0 rounded-2xl border-[1.5px] border-critical bg-card px-4 py-3 text-[15px] font-medium text-critical">
          {error || gateMsg}
        </p>
      )}
      {notice && !error && (
        <p role="status" className="m-0 rounded-2xl bg-saffron-tint px-4 py-3 text-[15px] font-medium text-ink">{notice}</p>
      )}

      {busy ? (
        <Skeleton label={t('app.write.generating')} />
      ) : post ? (
        <div className="flex flex-col gap-2">
          <PostCard
            key={animateKey}
            animateKey={animateKey}
            platform={platform}
            headline={post.headline}
            text={post.text}
            fullText={post.fullText}
            tags={post.tags}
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

      {post && (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <RollButton onClick={mainAction} disabled={busy} className="min-w-0 flex-[1_1_200px]">
              {!shareUrl(platform, '') && copied ? t('app.write.copied') : t(`app.write.postTo.${platform}`)}
            </RollButton>
            <button type="button" aria-label={copied ? t('app.write.copied') : t('app.write.copy')} title={t('app.write.copy')} onClick={() => copy(text)} disabled={busy} className={iconBtn}>
              {copied ? <Icons.Check size={20} /> : <Icons.Copy size={20} />}
            </button>
            <button type="button" aria-label={t('app.write.regen')} title={t('app.write.regen')} onClick={onRegenerate} disabled={busy || !canRefine} className={iconBtn}>
              <Icons.Refresh size={20} />
            </button>
            <span className="sr-only-sb" aria-live="polite">{copied ? t('app.write.copied') : ''}</span>
          </div>

          {posted ? (
            <p className="m-0 text-[14px] text-muted">{t('app.write.postedNote')}</p>
          ) : post.refined ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="m-0 flex-1 text-[14px] text-muted">{t('app.write.refinedOnce')}</p>
              {post.hasOtherVersion && (
                <RollButton variant="secondary" size="sm" arrow={false} onClick={onToggleVersion} disabled={busy}>
                  {t('app.write.switchVersion')}
                </RollButton>
              )}
            </div>
          ) : null}

          <form
            hidden={!canRefine}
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
