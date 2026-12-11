import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { drawPostImage, PORTRAIT_H, SIZE } from '../../utils/postImage'
import { attackLeaders, bannerLeaders, cardLeaders, ONE_LOOK, stageLeaders } from '../../data/bjpLeaders'
import { detailPageCount, drawDetailPage } from '../../utils/detailImage'

// The download's widths, largest first: 8K, then 4K, then the card's own size.
// A browser that cannot make a canvas that large (an iPhone stops near 16.7
// million pixels; a phone short of memory sooner) gets the next.
const WIDTHS = [7680, 4096, SIZE]
const IOS_MAX_PIXELS = 16_000_000
const isIOS = typeof navigator !== 'undefined'
  && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    try { canvas.toBlob(resolve, type, quality) } catch { resolve(null) }
  })
}

/**
 * The post drawn on the image card (utils/postImage.js), kept ready as a PNG
 * file for a click to share: a share must start inside the click, with
 * nothing awaited first. Draws only while `active`, and again whenever the
 * words, the look, the size or the writer change. `download()` draws the same
 * card at 8K (or the largest the device can) for the Download button.
 */
export default function usePostImage({ active, post, look: chosenLook, author, role, photo = '', bjp = null, against = '', split = false, speaker = '', sanghTemplate = 'classic', format = 'square', handles = null, slides = false }) {
  // The BJP's banner and stage cards have one look, the light one, on the card and its slides alike.
  const look = ONE_LOOK.includes(bjp?.template) && !post?.sangh ? 'light' : chosenLook
  const canvasRef = useRef(null)
  const [file, setFile] = useState(null)
  // The card's options as last drawn, for the large download.
  const lastOpts = useRef(null)
  const headline = post?.headline || ''
  const text = post?.text || ''
  const tags = (post?.tags || []).join(' ')
  const card = post?.imageCard
  const id = post?.id
  const sangh = Boolean(post?.sangh)
  // The BJP card's template and leaders (data/bjpLeaders.js), as one key for the effect.
  const bjpKey = bjp ? JSON.stringify(bjp) : ''
  const handlesKey = handles ? JSON.stringify(handles) : ''
  // The post's own words, for the detail slides that follow the headline card.
  // A two page post (sir's Prompt 2): page 1 is the card (the couplet, the hook under it), page 2 the
  // slide: its title, the four pointers and the conclusion.
  const twoPage = post?.pages || null
  const pagesKey = twoPage ? JSON.stringify(twoPage) : ''
  const detailBody = useMemo(() => {
    if (twoPage) {
      const bullets = (twoPage.pointers || []).map((p) => `• ${p}`)
      const end = (twoPage.conclusion || []).join(' ')
      return [...bullets, ...(end ? [end] : [])].join('\n')
    }
    const paras = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
    return (headline ? paras : paras.slice(1)).join('\n')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- twoPage is read through pagesKey
  }, [text, headline, pagesKey])
  const detailHeadline = twoPage?.title || headline || ''
  // The detail slides: [{ file, url }], made when the headline card is, and kept while it is shown.
  const [pages, setPages] = useState([])
  const [pagesBusy, setPagesBusy] = useState(false)
  const detailOpts = useRef(null)

  useEffect(() => {
    if (!active || !text || !canvasRef.current) return undefined
    let live = true
    setFile(null)
    const paras = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
    const rest = headline ? paras : paras.slice(1)
    // The Sangh's card carries the headline (the couplet) alone, and the
    // writer's photo when there is one.
    // A two page post's card carries the hook under its couplet; the rest is on the slide.
    const body = sangh ? '' : twoPage ? twoPage.hook || '' : rest.join('\n')
    const opts = {
      headline: headline || paras[0] || '',
      body,
      hashtags: tags ? tags.split(' ') : [],
      party: sangh ? 'sangh' : 'bjp',
      look,
      card: card || {},
      author: author || '',
      role: role || '',
      handles: handles || null,
      photo,
      format,
      ...(sangh ? { template: sanghTemplate } : !bjp ? {} : bjp.template === 'attack' ? { template: 'attack', against, split, speaker, ...attackLeaders(bjp.attackTeam) } : bjp.template === 'stage' ? { template: 'stage', ...stageLeaders(bjp.team) } : bjp.template === 'banner' ? { template: 'banner', ...bannerLeaders(bjp.front, bjp.team) } : { template: 'classic', ...cardLeaders(bjp.front, bjp.team) }),
    }
    lastOpts.current = opts
    // On screen, with no photo yet, the card shows where it goes ("add your
    // photo"); the file to share is drawn apart, without that.
    drawPostImage(canvasRef.current, { ...opts, placeholder: !photo })
      .then(async () => {
        if (!live) return null
        if (photo) return canvasRef.current
        const off = document.createElement('canvas')
        await drawPostImage(off, opts)
        return off
      })
      .then((c) => (live && c ? toBlob(c, 'image/png') : null))
      .then((blob) => {
        if (live && blob) setFile(new File([blob], `rssgpt-post-${id || 'new'}-${look}.png`, { type: 'image/png' }))
      })
    return () => {
      live = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- bjp is read through bjpKey
  }, [active, headline, text, tags, card, look, author, role, id, sangh, photo, bjpKey, against, split, speaker, sanghTemplate, format, handlesKey, pagesKey])

  useEffect(() => {
    if (!active || !slides || !detailBody) {
      setPages([])
      setPagesBusy(false)
      return undefined
    }
    let live = true
    setPagesBusy(true)
    const base = {
      headline: detailHeadline, body: detailBody, hashtags: tags ? tags.split(' ') : [], party: sangh ? 'sangh' : 'bjp',
      look, card: card || {}, author: author || '', role: role || '', format: 'portrait',
      // The BJP's words on one slide (two images in all); the Sangh's on up to three.
      ...(sangh ? {} : { maxPages: 1 }),
      // A story about the opposition: the slide wears the opposition card's colours.
      ...(!sangh && bjp?.template === 'attack' ? { against } : {}),
    }
    detailOpts.current = base
    ;(async () => {
      const made = []
      try {
        const n = await detailPageCount(base)
        for (let i = 0; i < n; i++) {
          const c = document.createElement('canvas')
          await drawDetailPage(c, { ...base, scale: 1 }, i)
          const blob = await toBlob(c, 'image/jpeg', 0.92)
          if (!blob) continue
          const file = new File([blob], `rssgpt-post-${id || 'new'}-${look}-p${i + 2}.jpg`, { type: 'image/jpeg' })
          made.push({ file, url: URL.createObjectURL(file) })
        }
      } catch {
        // The headline card still works without its slides.
      }
      if (!live) {
        made.forEach((m) => URL.revokeObjectURL(m.url))
        return
      }
      setPages((old) => {
        old.forEach((m) => URL.revokeObjectURL(m.url))
        return made
      })
      setPagesBusy(false)
    })()
    return () => {
      live = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- bjp is read through bjpKey
  }, [active, slides, detailBody, detailHeadline, headline, tags, card, look, author, role, id, sangh, bjpKey, against])

  // The card as a JPEG at Instagram's own size (1080 wide, `size` 'insta', the
  // default: quick) or at 8K (7680 wide, 'k8'), or the largest this device can
  // draw (an 8K PNG runs to 30-50 MB; at quality 0.95 the JPEG is a few MB and
  // reads the same). Resolves to a File, or null.
  const download = useCallback(async (size = 'insta') => {
    const opts = lastOpts.current
    if (!opts) return null
    const tall = opts.format === 'portrait' ? PORTRAIT_H / SIZE : 1
    for (const w of size === 'k8' ? WIDTHS : [SIZE]) {
      const width = isIOS ? Math.min(w, Math.floor(Math.sqrt(IOS_MAX_PIXELS / tall))) : w
      const c = document.createElement('canvas')
      try {
        await drawPostImage(c, { ...opts, scale: width / SIZE })
      } catch {
        continue
      }
      // A canvas larger than the browser allows draws nothing: its corner (the
      // card's stripe, never clear) stays empty.
      let drawn = false
      try { drawn = c.width > 0 && c.getContext('2d').getImageData(2, 2, 1, 1).data[3] > 0 } catch { /* next size */ }
      if (!drawn) { c.width = 0; c.height = 0; continue }
      const blob = await toBlob(c, 'image/jpeg', 0.95)
      c.width = 0; c.height = 0 // let the memory go now
      if (blob && blob.size > 10_000) {
        const label = width >= 7000 ? '8k' : width >= 3800 ? '4k' : 'insta'
        return new File([blob], `rssgpt-post-${id || 'new'}-${opts.look}-${label}.jpg`, { type: 'image/jpeg' })
      }
    }
    return null
  }, [id])

  // The headline card and every detail slide at the size chosen (as `download`), as Files.
  const downloadAll = useCallback(async (size = 'insta') => {
    const first = await download(size)
    if (!first) return []
    const base = detailOpts.current
    const label = /-(8k|4k|insta)\.jpg$/.exec(first.name)?.[1] || 'insta'
    const width = { '8k': 7680, '4k': 4096, insta: SIZE }[label]
    const out = [first]
    if (!base) return out
    try {
      const n = await detailPageCount(base)
      for (let i = 0; i < n; i++) {
        const c = document.createElement('canvas')
        await drawDetailPage(c, { ...base, scale: width / SIZE }, i)
        const blob = await toBlob(c, 'image/jpeg', 0.95)
        c.width = 0; c.height = 0
        if (blob && blob.size > 5_000) out.push(new File([blob], `rssgpt-post-${id || 'new'}-${base.look}-p${i + 2}-${label}.jpg`, { type: 'image/jpeg' }))
      }
    } catch {
      // The headline card alone is better than nothing.
    }
    return out
  }, [download, id])

  return { canvasRef, file, download, pages, pagesBusy, downloadAll }
}
