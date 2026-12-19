import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { canShareFile, downloadFile, SHARE_PLATFORMS, shareImage } from '../../utils/shareImage'
import { cx, Icons, PLATFORM_BRAND, PlatformLogo } from '../sb'
import BjpCardOptions from './BjpCardOptions.jsx'
import { zipFiles } from '../../utils/zipFiles'
import { ONE_LOOK } from '../../data/bjpLeaders'
import useMediaQuery from '../landing/useMediaQuery'
import useCopy from './useCopy'

/**
 * Below the post while it is shown as an image: the dark / light switch, a
 * share button per platform and Download (the way back to the text is the
 * page's own back button, top left).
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
  // A quarter turn (1 right, -1 left) of the photo already cut out: on the phone, at once.
  const turn = async (dir) => {
    const { turnImage } = await import('../../utils/cutout')
    photo.set(await turnImage(photo.value, dir))
  }
  const turnBtn = 'grid size-11 place-items-center rounded-full border-[1.5px] border-ink text-ink hover:bg-ink hover:text-paper'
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
          <>
            <button type="button" onClick={() => turn(-1)} className={turnBtn} aria-label={t('app.image.photoTurnLeft')} title={t('app.image.photoTurnLeft')}><Icons.RotateLeft size={19} /></button>
            <button type="button" onClick={() => turn(1)} className={turnBtn} aria-label={t('app.image.photoTurnRight')} title={t('app.image.photoTurnRight')}><Icons.RotateRight size={19} /></button>
            <button type="button" onClick={() => photo.set('')} className="min-h-11 px-2 text-[14px] font-semibold text-ink-2 underline underline-offset-4">
              {t('app.image.photoRemove')}
            </button>
          </>
        )}
      </div>
      <p className="m-0 text-[13px] text-muted">{error || (photo.value ? t('app.image.photoTurnNote') : t('app.image.photoNote'))}</p>
    </div>
  )
}

// The name and the role (पद) printed on the card; empty fields fall back to nothing.
function WhoFields({ who }) {
  const { t } = useTranslation()
  const field = 'h-12 w-full min-w-0 rounded-full border-[1.5px] border-ink bg-card px-4 text-[16px] font-semibold text-ink outline-none focus:border-saffron'
  return (
    <fieldset className="m-0 flex flex-col gap-2 rounded-[14px] border-0 bg-paper-2 p-3">
      <legend className="float-left mb-2 flex w-full items-baseline justify-between p-0 text-[14px] font-bold text-ink">
        {t('app.image.who.title')}
        {who.changed && (
          <button type="button" onClick={who.reset} className="min-h-8 px-1 text-[13px] font-semibold text-ink-2 underline underline-offset-4">
            {t('app.image.who.reset')}
          </button>
        )}
      </legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] text-muted">{t('app.image.who.name')}</span>
          <input value={who.name} maxLength={40} onChange={(e) => who.set({ name: e.target.value })} placeholder={t('app.image.who.namePh')} className={field} />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] text-muted">{t('app.image.who.role')}</span>
          <input value={who.role} maxLength={50} onChange={(e) => who.set({ role: e.target.value })} placeholder={t('app.image.who.rolePh')} className={field} />
        </label>
      </div>
      {who.handles && (
        <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {[['x', 'X (Twitter)'], ['facebook', 'Facebook'], ['instagram', 'Instagram']].map(([k, label]) => (
            <label key={k} className="flex min-w-0 flex-col gap-1">
              <span className="text-[13px] text-muted">{label}</span>
              <input value={who[k] || ''} maxLength={32} onChange={(e) => who.set({ [k]: e.target.value.replace(/\s+/g, '') })} placeholder="@handle" className={field} />
            </label>
          ))}
        </div>
      )}
    </fieldset>
  )
}

// The Sangh card's two layouts, each with a small drawing.
function SanghTemplates({ sangh }) {
  const { t } = useTranslation()
  return (
    <fieldset className="m-0 flex flex-col gap-2 rounded-[14px] border-0 bg-paper-2 p-3">
      <legend className="float-left mb-2 p-0 text-[14px] font-bold text-ink">{t('app.image.bjp.template')}</legend>
      <div role="radiogroup" aria-label={t('app.image.bjp.template')} className="grid grid-cols-2 gap-2">
        {['classic', 'ram'].map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={sangh.value === id}
            onClick={() => sangh.set(id)}
            className={cx(
              'flex items-center justify-center gap-2.5 rounded-[12px] border-[1.5px] px-2 py-2.5 text-[14px] font-semibold transition-colors',
              sangh.value === id ? 'border-saffron-deep bg-saffron-tint text-ink' : 'border-ink/30 bg-card text-ink-2 hover:border-ink',
            )}
          >
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md bg-ink text-[20px] leading-none text-saffron">
              {id === 'ram' ? <img src="/brand/ram-archer.webp" alt="" className="h-8 w-auto invert" /> : (
                <svg width="22" height="22" viewBox="0 0 32 32">
                  <path d="M8 3v27" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M9 4c5 1 9 3.5 15 4.5L17 12l7 3.5C18 17 13 15 9 15.5z" fill="#F07A1A" />
                </svg>
              )}
            </span>
            {t(`app.image.sanghTemplates.${id}`)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default function PostImagePanel({ file, download = null, text, look, onLook, photo = null, bjp = null, who = null, sangh = null, onTrack = null, slides = null, pages = [], pagesBusy = false, downloadAll = null }) {
  const { t } = useTranslation()
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  // The download is Instagram's own size (1080 wide); the 8K choice is gone.
  const size = 'insta'
  const multi = Boolean(slides?.on && pages.length)
  const files = multi ? [file, ...pages.map((p) => p.file)] : null
  const ready = Boolean(file) && !(slides?.on && pagesBusy)
  const sheet = file ? canShareFile(files || file) : false

  // The file is drawn when asked for, at the size chosen (8K takes a moment and a lot of memory).
  const save = async () => {
    if (!ready || saving) return
    setNote('')
    if (!download) { downloadFile(file); onTrack?.('download', { size: 'hd' }); return }
    setSaving(true)
    try {
      if (multi && downloadAll) {
        const all = await downloadAll(size)
        if (!all.length) { setNote(t('app.image.downloadFailed')); return }
        // One click may start one download: the card and its slides go together in one .zip.
        if (all.length > 1) downloadFile(await zipFiles(all, all[0].name.replace(/\.jpg$/, '.zip')))
        else downloadFile(all[0])
        onTrack?.('download', { size: /-(8k|4k|insta)\.jpg$/.exec(all[0].name)?.[1] || '' })
        return
      }
      const big = await download(size)
      if (big) {
        downloadFile(big)
        onTrack?.('download', { size: /-(8k|4k|insta)\.jpg$/.exec(big.name)?.[1] || '' })
      } else setNote(t('app.image.downloadFailed'))
    } catch {
      setNote(t('app.image.downloadFailed'))
    } finally {
      setSaving(false)
    }
  }

  const [copied, copy] = useCopy()

  const share = (platform) => {
    if (!ready) return
    setNote('')
    onTrack?.('share', { platform })
    shareImage({ file, files, text, platform }).then((how) => {
      if (how === 'opened') setNote(t('app.image.opened', { platform: t(`common.platforms.${platform}`) }))
    })
  }

  // A phone shows one set of choices at a time, as tabs under the card (which stays in view above them),
  // so a change can be seen without scrolling; a wider screen lists them all.
  const phone = useMediaQuery('(max-width: 639px)')
  const [tab, setTab] = useState('photo')
  const oneLook = ONE_LOOK.includes(bjp?.value?.template)
  const showLook = !oneLook
  const showSlides = Boolean(slides && !slides.fixed)
  const darkLightEl = (
    <>
      {/* The banner and the stage card have one look: no dark / light switch for them. */}
      {showLook && (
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
      )}
    </>
  )
  const slidesEl = (
    <>
      {showSlides && (
        <div role="radiogroup" aria-label={t('app.image.slides')} className="grid grid-cols-2 gap-1 rounded-full border-[1.5px] border-ink p-1">
          {[[false, 'slidesOne'], [true, 'slidesMore']].map(([on, key]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={slides.on === on}
              onClick={() => slides.set(on)}
              className={cx('h-10 rounded-full px-2 text-[14px] font-semibold transition-colors sm:text-[15px]', slides.on === on ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-2')}
            >
              {t(`app.image.${key}`)}
            </button>
          ))}
        </div>
      )}
    </>
  )
  const lookEl = <>{darkLightEl}{slidesEl}</>

  const shareEl = (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {SHARE_PLATFORMS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => share(p)}
            disabled={!ready}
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
        <button
          type="button"
          onClick={save}
          disabled={!ready || saving}
          aria-busy={saving}
          className="inline-flex min-h-12 min-w-0 flex-[1_1_200px] items-center justify-center gap-2 rounded-full bg-ink px-5 text-[16px] font-semibold text-paper transition-colors hover:bg-saffron-deep disabled:opacity-60"
        >
          {saving ? <span className="sb-spin block size-4 rounded-full border-2 border-current border-r-transparent" /> : <Icons.Download size={18} />}
          {saving ? t('app.image.downloading') : multi ? t('app.image.downloadAll', { count: pages.length + 1 }) : t('app.image.download')}
        </button>
        {/* The caption to paste beside the image, without going back to the text. */}
        <button
          type="button"
          onClick={() => copy(text)}
          disabled={!text}
          className="inline-flex min-h-12 min-w-0 flex-[1_1_200px] items-center justify-center gap-2 rounded-full border-[1.5px] border-ink px-5 text-[16px] font-semibold text-ink transition-colors hover:bg-paper-2 disabled:opacity-60"
        >
          {copied ? <Icons.Check size={18} /> : <Icons.Copy size={18} />}
          {copied ? t('app.write.copied') : t('app.write.copy')}
        </button>
      </div>
    </>
  )

  const col = (key, ...kids) => <div key={key} className="flex flex-col gap-3">{kids}</div>
  const tabs = [
    (photo || who || showLook) && ['photo', col('photo', photo && <PhotoPicker key="p" photo={photo} />, darkLightEl, who && <WhoFields key="w" who={who} />)],
    sangh && ['layout', <SanghTemplates key="layout" sangh={sangh} />],
    bjp && ['layout', <BjpCardOptions key="layout" bjp={bjp} section="layout" />],
    bjp && !bjp.against && ['leaders', <BjpCardOptions key="leaders" bjp={bjp} section="leaders" />],
    showSlides && ['slides', col('slides', slidesEl)],
    ['share', col('share', shareEl)],
  ].filter(Boolean)
  const current = tabs.find(([id]) => id === tab) || tabs[0]

  return (
    <div className="flex flex-col gap-4 rounded-[18px] border-[1.5px] border-ink bg-card p-4 sm:p-5">
      {phone ? (
        <>
          {/* The tabs share the row's width equally: no gap left on the right. */}
          <div role="tablist" aria-label={t('app.image.optionsTabs')} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden">
            {tabs.map(([id]) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`img-tab-${id}`}
                aria-selected={current[0] === id}
                aria-controls="img-tabpanel"
                onClick={() => setTab(id)}
                className={cx('min-h-11 flex-[1_1_auto] whitespace-nowrap rounded-full border-[1.5px] px-2 text-[13.5px] font-semibold transition-colors', current[0] === id ? 'border-ink bg-ink text-paper' : 'border-ink/30 text-ink hover:border-ink')}
              >
                {t(`app.image.tabs.${id}`)}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="img-tabpanel" aria-labelledby={`img-tab-${current[0]}`} className="flex flex-col gap-3">{current[1]}</div>
        </>
      ) : (
        <>
          {/* The writer's photo and name come first: people looked for the photo button under the leaders. */}
          {photo && <PhotoPicker photo={photo} />}
          {who && <WhoFields who={who} />}
          {sangh && <SanghTemplates sangh={sangh} />}
          {bjp && <BjpCardOptions bjp={bjp} />}
          {lookEl}
          {shareEl}
        </>
      )}
    </div>
  )
}
