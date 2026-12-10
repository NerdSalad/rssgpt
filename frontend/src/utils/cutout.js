/**
 * The writer's photo with its background removed, on the device: nothing is
 * uploaded. MediaPipe's selfie segmenter (Apache-2.0; the 250 KB model is in
 * public/models, the engine comes from jsDelivr, pinned, and loads only when
 * someone adds a photo) marks the person; the rest is cleared, the edge is
 * softened, and the result is cropped to the person, as a PNG data URL.
 *
 * Two looks: the whole photo first, to find the person, then the person's own
 * part of it, so the model (it sees 256 x 256) gives a clean edge even when
 * the person is small in the photo. Only the person's own shape is kept: bits
 * of the background the model was unsure of (text in a screenshot, a poster
 * behind) are dropped unless they touch the person.
 *
 * `turns`: quarter turns clockwise, for a photo that came in on its side.
 *
 * Loaded only when someone picks a photo (import()); the kept photo lives in
 * photoStore.js.
 */
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.1.1/wasm'
const MODEL = '/models/selfie_segmenter.tflite'
const MAX_IN = 1024 // longest side the segmenter looks at
// Longest side kept: the mask is laid over the photo at up to this size, so
// the person stays sharp on the 8K card (they stand some 3800 px tall there).
const MAX_OUT = 1600
const MAX_SRC = 3200 // the photo is held at up to this size while it is worked on
const EDGE_LO = 0.3 // the soft edge runs from here...
const EDGE_HI = 0.7 // ...to here (the model's confidence that it is the person)

let segmenter = null
async function getSegmenter() {
  if (segmenter) return segmenter
  const fileset = await FilesetResolver.forVisionTasks(WASM)
  segmenter = await ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL },
    runningMode: 'IMAGE',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  })
  return segmenter
}

function loadSrc(src) {
  return new Promise((resolve, reject) => {
    const url = typeof src === 'string' ? src : URL.createObjectURL(src)
    const img = new Image()
    const done = () => { if (typeof src !== 'string') URL.revokeObjectURL(url) }
    img.onload = () => { done(); resolve(img) }
    img.onerror = () => { done(); reject(new Error('not an image')) }
    img.src = url
  })
}

const canvas = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/** The image turned `turns` quarter turns clockwise, at up to `max` on its longest side. */
function turned(img, turns, max) {
  const q = ((turns % 4) + 4) % 4
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const w = Math.round(img.width * k)
  const h = Math.round(img.height * k)
  const c = q % 2 ? canvas(h, w) : canvas(w, h)
  const x = c.getContext('2d')
  x.translate(c.width / 2, c.height / 2)
  x.rotate((q * Math.PI) / 2)
  x.drawImage(img, -w / 2, -h / 2, w, h)
  return c
}

/**
 * The model's mask for a part of `base` (rx, ry, rw, rh), the person's own
 * shape only (personShape), or null when no one is there.
 */
function personMask(seg, base, rx, ry, rw, rh) {
  const k = Math.min(1, MAX_IN / Math.max(rw, rh))
  const src = canvas(Math.max(1, Math.round(rw * k)), Math.max(1, Math.round(rh * k)))
  src.getContext('2d').drawImage(base, rx, ry, rw, rh, 0, 0, src.width, src.height)
  const result = seg.segment(src)
  // The selfie segmenter's last mask is the person (the first, when there are two, the background).
  const mask = result.confidenceMasks[result.confidenceMasks.length - 1]
  const w = mask.width
  const h = mask.height
  const conf = mask.getAsFloat32Array().slice()
  result.close?.()
  return personShape(conf, w, h)
}

/**
 * From a confidence grid (0..1 per cell, w x h): the person's own shape.
 * { w, h, alpha (0..1 per cell, the soft edge), keep (1 per cell of the person's
 * patches), box: [x0, y0, x1, y1] in 0..1 } or null when no one is there.
 */
function personShape(conf, w, h) {
  // Each patch of cells the model thinks might be the person; the largest is the person.
  const label = new Int32Array(w * h).fill(-1)
  const sizes = []
  const stack = []
  for (let i = 0; i < w * h; i++) {
    if (label[i] !== -1 || conf[i] <= EDGE_LO) continue
    const id = sizes.length
    let n = 0
    label[i] = id
    stack.push(i)
    while (stack.length) {
      const j = stack.pop()
      n++
      const x = j % w
      const y = (j - x) / w
      const near = [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]
      for (const q of near) {
        if (q >= 0 && label[q] === -1 && conf[q] > EDGE_LO) {
          label[q] = id
          stack.push(q)
        }
      }
    }
    sizes.push(n)
  }
  if (!sizes.length) return null
  const big = Math.max(...sizes)
  if (big < w * h * 0.004) return null // a speck, not a person
  // Kept: the largest patch, and any other at least a third its size (two people side by side).
  const keep = sizes.map((n) => n >= big / 3)

  const alpha = new Float32Array(w * h)
  const kept = new Uint8Array(w * h)
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let i = 0; i < w * h; i++) {
    if (label[i] < 0 || !keep[label[i]]) continue
    kept[i] = 1
    const a = Math.max(0, Math.min(1, (conf[i] - EDGE_LO) / (EDGE_HI - EDGE_LO)))
    alpha[i] = a
    if (a > 0.15) {
      const x = i % w
      const y = (i - x) / w
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  if (x1 < x0 || y1 < y0) return null
  return { w, h, alpha, keep: kept, box: [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h] }
}

function maskCanvas({ w, h, alpha }) {
  const m = canvas(w, h)
  const mctx = m.getContext('2d')
  const md = mctx.createImageData(w, h)
  for (let i = 0; i < w * h; i++) md.data[i * 4 + 3] = Math.round(alpha[i] * 255)
  mctx.putImageData(md, 0, 0)
  return m
}

const SERVER_SIDE = 1600 // the photo is sent at up to this size
const SERVER_WAIT = 45000 // ms; past it, the phone's own model does it
const GRID = 320 // the server's mask is looked at this small to find the person's patches

const asOut = (c) => {
  // WebP keeps it small enough to stay saved on the phone (PNG where WebP is not made).
  const webp = c.toDataURL('image/webp', 0.92)
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png')
}

/**
 * The server's cut (backend/services/cutout_service.py, a far larger model than
 * the phone's): the photo goes up, the person's mask comes back. Null when it
 * cannot be had (offline, the mock API, too slow, the day's cap): the phone's own
 * model does it then.
 */
async function serverCut(base) {
  const { USE_MOCK, postBytes } = await import('../api/client')
  if (USE_MOCK) return null
  const k = Math.min(1, SERVER_SIDE / Math.max(base.width, base.height))
  const up = canvas(Math.round(base.width * k), Math.round(base.height * k))
  up.getContext('2d').drawImage(base, 0, 0, up.width, up.height)
  const jpeg = await new Promise((r) => up.toBlob(r, 'image/jpeg', 0.9))
  if (!jpeg) return null
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), SERVER_WAIT)
  let png
  try {
    png = await postBytes('/photo/mask', jpeg, { signal: stop.signal })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
  const url = URL.createObjectURL(png)
  let maskImg
  try {
    maskImg = await loadSrc(url)
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
  // The grey mask as alpha, at the size sent.
  const mw = up.width
  const mh = up.height
  const m = canvas(mw, mh)
  const mx = m.getContext('2d')
  mx.drawImage(maskImg, 0, 0, mw, mh)
  const d = mx.getImageData(0, 0, mw, mh)
  for (let i = 0; i < mw * mh; i++) {
    d.data[i * 4 + 3] = d.data[i * 4]
    d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 0
  }
  mx.putImageData(d, 0, 0)
  // The person's own patches, on a small grid: a stray bit of background is left out.
  const gk = Math.min(1, GRID / Math.max(mw, mh))
  const gw = Math.max(1, Math.round(mw * gk))
  const gh = Math.max(1, Math.round(mh * gk))
  const g = canvas(gw, gh)
  const gx = g.getContext('2d')
  gx.drawImage(m, 0, 0, gw, gh)
  const ga = gx.getImageData(0, 0, gw, gh).data
  const conf = new Float32Array(gw * gh)
  for (let i = 0; i < gw * gh; i++) conf[i] = ga[i * 4 + 3] / 255
  const shape = personShape(conf, gw, gh)
  if (!shape) return null
  const keep = canvas(gw, gh)
  const kx = keep.getContext('2d')
  const kd = kx.createImageData(gw, gh)
  for (let i = 0; i < gw * gh; i++) kd.data[i * 4 + 3] = shape.keep[i] ? 255 : 0
  kx.putImageData(kd, 0, 0)
  return { mask: m, keep, box: shape.box }
}

/** A photo file (or image URL) -> the person alone, as a WebP (or PNG) data URL. */
export async function cutOutPerson(file, turns = 0) {
  const img = await loadSrc(file)
  const base = turned(img, turns, MAX_SRC)
  const W = base.width
  const H = base.height

  const sv = await serverCut(base)
  if (sv) {
    const [c0, c1, c2, c3] = sv.box
    const cw = (c2 - c0) * W
    const ch = (c3 - c1) * H
    const s = Math.min(1, MAX_OUT / Math.max(cw, ch))
    const fin = canvas(Math.max(1, Math.round(cw * s)), Math.max(1, Math.round(ch * s)))
    const f = fin.getContext('2d')
    const part = (c) => [c0 * c.width, c1 * c.height, (c2 - c0) * c.width, (c3 - c1) * c.height, 0, 0, fin.width, fin.height]
    f.drawImage(sv.mask, ...part(sv.mask))
    // Only the person's patches: their edge softened a little, the mask's own edge kept within.
    f.globalCompositeOperation = 'destination-in'
    f.filter = `blur(${(fin.width / ((c2 - c0) * sv.keep.width) * 0.8).toFixed(2)}px)`
    f.drawImage(sv.keep, ...part(sv.keep))
    f.filter = 'none'
    f.globalCompositeOperation = 'source-in'
    f.drawImage(base, c0 * W, c1 * H, cw, ch, 0, 0, fin.width, fin.height)
    return asOut(fin)
  }

  const seg = await getSegmenter()

  // First look: where the person is in the whole photo.
  const first = personMask(seg, base, 0, 0, W, H)
  if (!first) throw new Error('no person found')
  // Second look: that part with a margin, so the person fills what the model sees.
  const [b0, b1, b2, b3] = first.box
  const mx = (b2 - b0) * W * 0.12
  const my = (b3 - b1) * H * 0.12
  const rx = Math.max(0, Math.floor(b0 * W - mx))
  const ry = Math.max(0, Math.floor(b1 * H - my))
  const rw = Math.min(W, Math.ceil(b2 * W + mx)) - rx
  const rh = Math.min(H, Math.ceil(b3 * H + my)) - ry
  const second = personMask(seg, base, rx, ry, rw, rh)
  // A second look that finds no one, or only a sliver of the first, is not trusted: the first stands.
  const near = second && (second.box[2] - second.box[0]) * rw > (b2 - b0) * W * 0.5
  const use = near ? { m: second, rx, ry, rw, rh } : { m: first, rx: 0, ry: 0, rw: W, rh: H }

  const { m: mk } = use
  const [c0, c1, c2, c3] = mk.box
  const cx = use.rx + c0 * use.rw
  const cy = use.ry + c1 * use.rh
  const cw = (c2 - c0) * use.rw
  const ch = (c3 - c1) * use.rh
  const s = Math.min(1, MAX_OUT / Math.max(cw, ch))
  const fin = canvas(Math.max(1, Math.round(cw * s)), Math.max(1, Math.round(ch * s)))
  const f = fin.getContext('2d')
  // The mask, its soft edge kept in step with the larger size.
  const cell = fin.width / ((c2 - c0) * mk.w)
  f.filter = `blur(${Math.max(0.6, 0.5 * cell).toFixed(2)}px)`
  f.drawImage(maskCanvas(mk), c0 * mk.w, c1 * mk.h, (c2 - c0) * mk.w, (c3 - c1) * mk.h, 0, 0, fin.width, fin.height)
  f.filter = 'none'
  f.globalCompositeOperation = 'source-in'
  f.drawImage(base, cx, cy, cw, ch, 0, 0, fin.width, fin.height)
  return asOut(fin)
}

/** A kept photo (data URL) turned `turns` quarter turns clockwise: for one whose first photo is gone. */
export async function turnImage(dataUrl, turns = 1) {
  return asOut(turned(await loadSrc(dataUrl), turns, MAX_OUT))
}
