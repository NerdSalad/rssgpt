/**
 * The "in depth" slides that follow the headline card (utils/postImage.js), so a post can go out
 * as two or three images instead of one crowded one: the first is the headline alone, the next
 * carry the post's own words, large and with room to breathe, then its hashtags.
 *
 * Same look as the card (the party's header and colours, the writer's name and post in the
 * footer), none of its art. A long post is paged (at most MAX_PAGES slides); beyond that the last
 * line ends in an ellipsis.
 */
import { HIND, KHAND, LOOKS, PARTIES, PORTRAIT_H, SIZE, loadFonts, loadImage, noDashes, fit, wrap } from './postImage'

const PAD = 60
const WIDTH = SIZE - 2 * PAD
const TOP_H = 128
const FOOT_H = 168
const LH = 1.5
export const MAX_PAGES = 3

let measureCtx = null
function measurer() {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  return measureCtx
}

const isTagLine = (s) => {
  const words = s.trim().split(/\s+/)
  return words.length > 0 && words.every((w) => w.startsWith('#'))
}

/** The body's paragraphs (hashtag-only paragraphs dropped: the tags are drawn on their own). */
function paragraphsOf(body) {
  return String(body || '')
    .split(/\n\s*\n|\n/)
    .map((s) => noDashes(s.trim()))
    .filter((s) => s && !isTagLine(s))
}

/** The text cut into pages of lines at the largest size (52 px down to 30) that fits MAX_PAGES. */
function paginate(paragraphs, tags, boxH) {
  const ctx = measurer()
  const build = (size) => {
    ctx.font = `500 ${size}px ${HIND}`
    const measure = (s) => ctx.measureText(s).width
    const items = []
    paragraphs.forEach((p) => {
      wrap(p, WIDTH, measure).forEach((text) => items.push({ text }))
      items.push({ gap: true })
    })
    if (tags) wrap(tags, WIDTH, measure).forEach((text) => items.push({ text, tags: true }))
    while (items.at(-1)?.gap) items.pop()
    const lineH = size * LH
    const gapH = size * 0.55
    const pages = [[]]
    let y = 0
    for (const it of items) {
      const h = it.gap ? gapH : lineH
      if (y + h > boxH && pages.at(-1).length) {
        pages.push([])
        y = 0
      }
      if (it.gap && !pages.at(-1).length) continue
      pages.at(-1).push(it)
      y += h
    }
    return { size, pages }
  }
  for (let size = 52; size >= 30; size -= 2) {
    const r = build(size)
    if (r.pages.length <= MAX_PAGES) return r
  }
  const r = build(30)
  r.pages = r.pages.slice(0, MAX_PAGES)
  const last = r.pages.at(-1)
  const end = [...last].reverse().find((l) => l.text)
  if (end) {
    const ctx2 = measurer()
    ctx2.font = `500 30px ${HIND}`
    let t = end.text
    while (t && ctx2.measureText(`${t}…`).width > WIDTH) t = t.split(' ').slice(0, -1).join(' ')
    end.text = `${t}…`
  }
  return r
}

/** The headline's lines at the largest size that fits three, and where the words start under it. */
function headlineLayout(headline) {
  const title = noDashes(String(headline || '').replace(/\s*\n+\s*/g, ' ').trim())
  const hl = fit(title, {
    width: WIDTH, height: 3 * 56 * 1.2, max: 56, min: 38, lineHeight: 1.2,
    measureAt: (s, text) => { measurer().font = `700 ${s}px ${KHAND}`; return measurer().measureText(text).width },
  })
  const bottom = 292 + (hl.lines.length - 1) * hl.size * 1.2
  return { ...hl, bodyY: Math.round(bottom + 96) }
}

function plan({ headline, body, hashtags, format }) {
  const HT = format === 'square' ? SIZE : PORTRAIT_H
  const hl = headlineLayout(headline)
  const boxH = HT - FOOT_H - 40 - hl.bodyY
  const tags = (hashtags || []).filter(Boolean).join(' ')
  return { HT, boxH, hl, ...paginate(paragraphsOf(body), tags, boxH) }
}

/** How many slides this post's words make (1 to MAX_PAGES), 0 when there are none. */
export async function detailPageCount(opts) {
  await loadFonts()
  if (!paragraphsOf(opts.body).length) return 0
  return plan(opts).pages.length
}

/**
 * Draws slide `index` (0-based) of the post's words onto `canvas`:
 * { headline, body, hashtags, party, look, card, author, role, format, scale }.
 */
export async function drawDetailPage(canvas, opts, index = 0) {
  const { party = 'bjp', look = 'dark', card = {}, author = '', role = '', scale = 1 } = opts
  await loadFonts()
  const { HT, size, pages, hl } = plan(opts)
  const total = pages.length
  const P = PARTIES[party] || PARTIES.bjp
  const T = (LOOKS[look] || LOOKS.dark)[party] || LOOKS.dark.bjp
  const logo = P.mirror ? null : await loadImage(P.logo)

  canvas.width = Math.round(SIZE * scale)
  canvas.height = Math.round(HT * scale)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  ctx.textBaseline = 'alphabetic'

  // Ground: the card's gradient, with its glow top right.
  const g = ctx.createLinearGradient(0, 0, SIZE * 0.35, HT)
  T.bg.forEach((c, i) => g.addColorStop(i / (T.bg.length - 1), c))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SIZE, HT)
  const glow = ctx.createRadialGradient(SIZE - 90, 150, 0, SIZE - 90, 150, 560)
  glow.addColorStop(0, T.glow)
  glow.addColorStop(1, 'rgba(255,153,51,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, SIZE, HT)

  // Header: the party's mark and name, "in detail" and the page on the right.
  const nameX = logo ? PAD + 84 : PAD
  if (logo) {
    // The mark is white: on the light look it stands on a dark disc.
    if (look === 'light') {
      ctx.fillStyle = T.l1
      ctx.beginPath()
      ctx.arc(PAD + 34, 64, 40, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.drawImage(logo, PAD, 30, 68, 68)
  }
  ctx.fillStyle = T.ink
  ctx.font = `700 38px ${HIND}`
  ctx.fillText(P.name, nameX, 70)
  ctx.fillStyle = T.strong
  ctx.font = `600 27px ${HIND}`
  ctx.fillText(P.line, nameX, 106)
  const stripe = ctx.createLinearGradient(0, 0, SIZE, 0)
  P.stripe.forEach((c, i) => stripe.addColorStop(i / (P.stripe.length - 1), c))
  ctx.fillStyle = stripe
  ctx.fillRect(0, TOP_H, SIZE, 7)

  // Kicker and headline (the context of what follows).
  const kicker = String(card.kicker || P.kicker).trim()
  ctx.font = `700 30px ${HIND}`
  const kw = ctx.measureText(kicker).width + 52
  ctx.fillStyle = T.kickerBg
  ctx.beginPath()
  ctx.roundRect(PAD, 172, kw, 52, 26)
  ctx.fill()
  ctx.fillStyle = T.kickerInk
  ctx.fillText(kicker, PAD + 26, 208)
  const label = total > 1 ? `विस्तार से  ${index + 1}/${total}` : 'विस्तार से'
  ctx.font = `600 28px ${HIND}`
  ctx.fillStyle = T.muted
  ctx.textAlign = 'right'
  ctx.fillText(label, SIZE - PAD, 208)
  ctx.textAlign = 'left'

  ctx.fillStyle = T.l1
  ctx.font = `700 ${hl.size}px ${KHAND}`
  hl.lines.forEach((line, i) => ctx.fillText(line, PAD, 292 + i * hl.size * 1.2))
  ctx.fillStyle = T.bar
  ctx.fillRect(PAD, hl.bodyY - 40, 120, 6)

  // The words: large, with room.
  ctx.font = `500 ${size}px ${HIND}`
  let y = hl.bodyY + size * 0.95
  for (const it of pages[Math.min(index, total - 1)] || []) {
    if (it.gap) { y += size * 0.55; continue }
    ctx.fillStyle = it.tags ? T.tags : T.ink
    ctx.fillText(it.text, PAD, y)
    y += size * LH
  }

  // Footer: the writer, or the party's line.
  ctx.fillStyle = T.foot
  ctx.fillRect(0, HT - FOOT_H, SIZE, FOOT_H)
  ctx.fillStyle = T.footLine
  ctx.fillRect(0, HT - FOOT_H, SIZE, T.footLineW || 4)
  if (author) {
    ctx.fillStyle = T.brand
    ctx.font = `700 44px ${HIND}`
    ctx.fillText(author, PAD, HT - FOOT_H + 76)
    if (role) {
      ctx.fillStyle = T.tags
      ctx.font = `600 30px ${HIND}`
      ctx.fillText(role, PAD, HT - FOOT_H + 122)
    }
  } else {
    ctx.fillStyle = T.brand
    ctx.font = `600 32px ${HIND}`
    ctx.fillText(P.line, PAD, HT - FOOT_H + 98)
  }
  if (P.mirror) {
    ctx.textAlign = 'right'
    ctx.fillStyle = T.brand
    ctx.font = `800 46px ${HIND}`
    ctx.fillText('RSS-GPT', SIZE - PAD, HT - FOOT_H + 80)
    ctx.fillStyle = T.muted
    ctx.font = `500 26px ${HIND}`
    ctx.fillText('AI से बनी पोस्ट', SIZE - PAD, HT - FOOT_H + 120)
    ctx.textAlign = 'left'
  }
}
