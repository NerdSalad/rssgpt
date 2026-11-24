import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { canShareFile, downloadFile, SHARE_PLATFORMS, shareImage } from '../../utils/shareImage'
import { cx, Icons, PLATFORM_BRAND, PlatformLogo, RollButton } from '../sb'
import BjpCardOptions from './BjpCardOptions.jsx'

/**
 * Below the post while it is shown as an image: the dark / light switch, a
 * share button per platform, Download, and the way back to the text post.
 * `file` is the drawn card as a PNG (usePostImage), null while drawing.
 */
function PhotoPicker({ photo }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    setError('')
    try {
      const { cutOutPerson } = await import('../../utils/cutout')
      photo.set(await cutOutPerson(f))
    } catch {
      setError(t('app.image.photoFailed'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-2 rounded-[14px] bg-paper-2 p-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {photo.value && <img src={photo.value} alt="" className="size-12 rounded-full bg-saffron-tint object-cover object-top" />}
        <label className={cx('inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-ink px-4 text-[15px] font-semibold text-paper hover:bg-saffron-deep', busy && 'pointer-events-none opacity-60')}>
          <input type="file" accept="image/*" className="sr-only-sb" onChange={pick} disabled={busy} />
          {busy ? <span className="sb-spin block size-4 rounded-full border-2 border-current border-r-transparent" /> : <Icons.Plus size={17} />}
          {busy ? t('app.image.photoWorking') : photo.value ? t('app.image.photoChange') : t('app.image.photoAdd')}
        </label>
        {photo.value && !busy && (
          <button type="button" onClick={() => photo.set('')} className="min-h-11 px-2 text-[14px] font-semibold text-ink-2 underline underline-offset-4">
            {t('app.image.photoRemove')}
          </button>
        )}
      </div>
      <p className="m-0 text-[13px] text-muted">{error || t('app.image.photoNote')}</p>
    </div>
  )
}

export default function PostImagePanel({ file, text, look, onLook, onBack, photo = null, bjp = null }) {
  const { t } = useTranslation()
  const [note, setNote] = useState('')
  const sheet = file ? canShareFile(file) : false

  const share = (platform) => {
    if (!file) return
    setNote('')
    shareImage({ file, text, platform }).then((how) => {
      if (how === 'opened') setNote(t('app.image.opened', { platform: t(`common.platforms.${platform}`) }))
    })
  }

  return (
    <div className="flex flex-col gap-4 rounded-[18px] border-[1.5px] border-ink bg-card p-4 sm:p-5">
      {bjp && <BjpCardOptions bjp={bjp} />}
      {photo && <PhotoPicker photo={photo} />}
      <div role="radiogroup" aria-label={t('app.image.look')} className="grid grid-cols-2 gap-1 rounded-full border-[1.5px] border-ink p-1">
        {['dark', 'light'].map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={look === id}
            onClick={() => onLook(id)}
            className={cx('h-10 rounded-full text-[15px] font-semibold transition-colors', look === id ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-2')}
          >
            {t(`app.image.looks.${id}`)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {SHARE_PLATFORMS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => share(p)}
            disabled={!file}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-bold text-white transition hover:brightness-110 disabled:opacity-50"
            style={{ background: PLATFORM_BRAND[p]?.bg }}
          >
            <PlatformLogo platform={p} size={18} />
            {t(`common.platforms.${p}`)}
          </button>
        ))}
      </div>
      <p className="m-0 text-[13px] leading-relaxed text-muted">{sheet ? t('app.image.sheet') : t('app.image.how')}</p>
      {note && <p role="status" className="m-0 text-[14px] font-semibold text-ink">{note}</p>}

      <div className="flex flex-wrap items-center gap-2.5">
        <RollButton onClick={() => file && downloadFile(file)} disabled={!file} className="min-w-0 flex-[1_1_200px]">
          {t('app.image.download')}
        </RollButton>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-ink px-4 text-[15px] font-semibold text-ink transition-colors hover:bg-paper-2"
        >
          <Icons.ArrowLeft size={18} />
          {t('app.image.back')}
        </button>
      </div>
    </div>
  )
}
