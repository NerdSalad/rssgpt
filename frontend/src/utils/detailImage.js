/**
 * The "in depth" slides that follow the headline card (utils/postImage.js), so a post can go out
 * as two or three images instead of one crowded one: the first is the headline alone, the next
 * carry the post's own words, large and with room to breathe, then its hashtags.
 *
 * Same look as the card (the party's header and colours, the writer's name and post in the
 * footer), none of its art. A long post is paged (at most MAX_PAGES slides); beyond that the last
 * line ends in an ellipsis.
 */
import { AGAINST, HIND, KHAND, LOOKS, PARTIES, PORTRAIT_H, SIZE, dropHeadlineEcho, loadFonts, loadImage, noDashes, fit, wrap } from './postImage'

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
function paginate(paragraphs, tags, boxH, maxPages = MAX_PAGES) {
  const ctx = measurer()
  const build = (size) => {
    ctx.font = `500 ${size}px ${HIND}`
    const measure = (s) => ctx.measureText(s).width
    const lineH = size * LH
    const gapH = size * 0.55
    // Each paragraph a block of lines; the tags one more.
    const blocks = paragraphs.map((p) => wrap(p, WIDTH, measure).map((text) => ({ text })))
    if (tags) blocks.push(wrap(tags, WIDTH, measure).map((text) => ({ text, tags: true })))
    const pages = [[]]
    let y = 0
    blocks.forEach((lines, b) => {
      const gap = b > 0 && pages.at(-1).length ? gapH : 0
      // A paragraph that would run over onto the next slide starts on it instead,
      // so no slide ends mid-sentence (unless the paragraph is longer than a slide).
      if (pages.at(-1).length && y + gap + lines.length * lineH > boxH && lines.length * lineH <= boxH) {
        pages.push([])
        y = 0
      } else if (gap) {
        pages.at(-1).push({ gap: true })
        y += gap
      }
      for (const it of lines) {
        if (y + lineH > boxH && pages.at(-1).length) {
          pages.push([])
          y = 0
        }
        pages.at(-1).push(it)
        y += lineH
      }
    })
    return { size, pages }
  }
  for (let size = 52; size >= 30; size -= 2) {
    const r = build(size)
    if (r.pages.length <= maxPages) return r
  }
  const r = build(30)
  r.pages = r.pages.slice(0, maxPages)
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

// `maxPages`: how many slides the words may take; the BJP's post takes one
// (the headline card and one slide), the words smaller first, then cut.
function plan({ headline, body, hashtags, format, maxPages = MAX_PAGES }) {
  const HT = format === 'square' ? SIZE : PORTRAIT_H
  const hl = headlineLayout(headline)
  const boxH = HT - FOOT_H - 40 - hl.bodyY
  const tags = (hashtags || []).filter(Boolean).join(' ')
  // The headline sits right above the words: a body that opens by repeating it loses that sentence.
  return { HT, boxH, hl, ...paginate(paragraphsOf(dropHeadlineEcho(body, headline)), tags, boxH, maxPages) }
}

/** A silhouette (black on clear) in one colour, at w x h layout units, drawn at `scale`. */
function tintedAt(img, w, h, color, scale) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * scale))
  c.height = Math.max(1, Math.round(h * scale))
  const g = c.getContext('2d')
  g.drawImage(img, 0, 0, c.width, c.height)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = color
  g.fillRect(0, 0, c.width, c.height)
  return c
}

const light = (look) => look === 'light'

/**
 * A corner ornament: quarter rings, a fan of rays and a row of dots, from the corner (x, y)
 * into the card (sx, sy are +1 or -1: which way is inward).
 */
function ornament(ctx, x, y, sx, sy, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sx, sy)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  // Quarter rings.
  ;[[70, 0.5, 5], [120, 0.32, 3], [170, 0.22, 2], [230, 0.14, 2]].forEach(([r, a, w]) => {
    ctx.globalAlpha = a
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI / 2)
    ctx.stroke()
  })
  // Rays between the rings, like petals.
  ctx.globalAlpha = 0.28
  ctx.lineWidth = 2
  for (let i = 1; i < 9; i++) {
    const t = (i / 9) * (Math.PI / 2)
    ctx.beginPath()
    ctx.moveTo(Math.cos(t) * 78, Math.sin(t) * 78)
    ctx.lineTo(Math.cos(t) * 162, Math.sin(t) * 162)
    ctx.stroke()
  }
  // Dots on the outer ring.
  ctx.globalAlpha = 0.4
  for (let i = 0; i <= 10; i++) {
    const t = (i / 10) * (Math.PI / 2)
    ctx.beginPath()
    ctx.arc(Math.cos(t) * 200, Math.sin(t) * 200, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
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
  const { party = 'bjp', look = 'dark', card = {}, author = '', role = '', scale = 1, against = '' } = opts
  await loadFonts()
  const { HT, size, pages, hl } = plan(opts)
  const total = pages.length
  const P = PARTIES[party] || PARTIES.bjp
  // A story about the opposition: the slide wears the opposition card's ground (blue for the Congress,
  // red for the Samajwadi Party), the party's symbol crossed out faintly behind, a saffron band at the foot.
  const A = against && party === 'bjp' ? AGAINST[against] || AGAINST.congress : null
  const T = A
    ? {
        bg: A.ground, glow: `${A.glow}0.5)`, l1: '#ffffff', ink: '#ffffff', muted: 'rgba(255,255,255,0.82)', strong: '#ffd60a',
        kickerBg: A.bars[0].bg, kickerInk: A.bars[0].ink, bar: '#ffd60a', tags: '#ffd60a', brand: '#ffffff',
        foot: '#ee7424', footLine: '#b8470c', footLineW: 6,
      }
    : (LOOKS[look] || LOOKS.dark)[party] || LOOKS.dark.bjp
  // Behind the words: the bhagwa dhwaj on the Sangh's slides, Shri Ram Mandir's silhouette on the BJP's.
  const bjpSlide = !P.mirror
  const [logo, flag, mandir, sym] = await Promise.all([
    P.mirror ? null : loadImage(P.logo),
    bjpSlide ? null : loadImage(PARTIES.sangh.flag),
    bjpSlide && !A ? loadImage('/post-card/ram-mandir-silhouette.svg') : null,
    A ? loadImage(A.symbol) : null,
  ])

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

  // Shri Ram Mandir, wide and faint, standing on the footer (the landing page's drawing).
  if (mandir) {
    const mw = SIZE - 40
    const mh = (mandir.height / mandir.width) * mw
    ctx.save()
    ctx.globalAlpha = light(look) ? 0.18 : 0.15
    ctx.drawImage(tintedAt(mandir, mw, mh, T.bar, scale), (SIZE - mw) / 2, HT - FOOT_H - mh, mw, mh)
    ctx.restore()
  }
  // The bhagwa dhwaj, large and faint behind the words.
  if (flag) {
    const fw = 780
    const fh = (flag.height / flag.width) * fw
    ctx.save()
    ctx.globalAlpha = light(look) ? 0.13 : 0.1
    ctx.drawImage(flag, (SIZE - fw) / 2 + 60, TOP_H + (HT - FOOT_H - TOP_H - fh) / 2, fw, fh)
    ctx.restore()
  }
  // The opposition's symbol, large and faint, crossed out (as on its card).
  if (sym) {
    const boxW = 760
    const boxH = HT - FOOT_H - TOP_H - 40
    const k = Math.min(boxW / sym.width, boxH / sym.height)
    const w = sym.width * k
    const h = sym.height * k
    const cx = SIZE / 2
    const cy = TOP_H + 20 + boxH / 2
    ctx.save()
    ctx.globalAlpha = A.symbolAlpha * 0.7
    ctx.drawImage(A.tint === false ? sym : tintedAt(sym, w, h, '#ffffff', scale), cx - w / 2, cy - h / 2, w, h)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = A.crossAlpha * 0.8
    ctx.strokeStyle = A.cross
    ctx.lineCap = 'round'
    ctx.lineWidth = Math.min(w, h) * 0.12
    ctx.beginPath()
    ctx.moveTo(cx - w * 0.46, cy - h * 0.46); ctx.lineTo(cx + w * 0.46, cy + h * 0.46)
    ctx.moveTo(cx + w * 0.46, cy - h * 0.46); ctx.lineTo(cx - w * 0.46, cy + h * 0.46)
    ctx.stroke()
    ctx.restore()
  } else {
    // A mandala-like ornament top right, and its mirror bottom left.
    ornament(ctx, SIZE, TOP_H + 7, -1, 1, T.bar)
    ornament(ctx, 0, HT - FOOT_H, 1, -1, T.bar)
  }

  // Header: the party's mark and name, "in detail" and the page on the right.
  const nameX = logo ? PAD + 84 : PAD
  if (logo) {
    // The mark is white: on the light look it stands on a dark disc.
    if (look === 'light' && !A) {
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
  // "In detail" (and the page) at the top right, across from the party's mark at the top left.
  {
    const label = total > 1 ? `विस्तार से  ${index + 1}/${total}` : 'विस्तार से'
    ctx.font = `700 32px ${HIND}`
    ctx.fillStyle = T.strong
    ctx.textAlign = 'right'
    ctx.fillText(label, SIZE - PAD, 76)
    ctx.textAlign = 'left'
  }
  const stripe = ctx.createLinearGradient(0, 0, SIZE, 0)
  P.stripe.forEach((c, i) => stripe.addColorStop(i / (P.stripe.length - 1), c))
  ctx.fillStyle = stripe
  ctx.fillRect(0, TOP_H, SIZE, 7)

  // The block (kicker, headline, words) sits in the middle of the space between header and footer.
  const page = pages[Math.min(index, total - 1)] || []
  const bodyH = page.reduce((h, it) => h + (it.gap ? size * 0.55 : size * LH), 0)
  const used = hl.bodyY - 172 + bodyH
  const top = TOP_H + 7 + 36
  const avail = HT - FOOT_H - 36 - top
  const dy = Math.max(top - 172, top + (avail - used) / 2 - 172)
  ctx.save()
  ctx.translate(0, dy)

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
  ctx.fillStyle = T.l1
  ctx.font = `700 ${hl.size}px ${KHAND}`
  hl.lines.forEach((line, i) => ctx.fillText(line, PAD, 292 + i * hl.size * 1.2))
  ctx.fillStyle = T.bar
  ctx.fillRect(PAD, hl.bodyY - 40, 120, 6)

  // The words: large, with room.
  ctx.font = `500 ${size}px ${HIND}`
  let y = hl.bodyY + size * 0.95
  for (const it of page) {
    if (it.gap) { y += size * 0.55; continue }
    ctx.fillStyle = it.tags ? T.tags : T.ink
    ctx.fillText(it.text, PAD, y)
    y += size * LH
  }
  ctx.restore()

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
