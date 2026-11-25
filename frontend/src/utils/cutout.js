/**
 * The writer's photo with its background removed, on the device: nothing is
 * uploaded. MediaPipe's selfie segmenter (Apache-2.0; the 250 KB model is in
 * public/models, the engine comes from jsDelivr, pinned, and loads only when
 * someone adds a photo) marks the person; the rest is cleared, the edge is
 * softened, and the result is cropped to the person, as a PNG data URL.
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

function loadFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not an image')) }
    img.src = url
  })
}

/** A photo file -> the person alone, as a PNG data URL. */
export async function cutOutPerson(file) {
  const img = await loadFile(file)
  const k = Math.min(1, MAX_IN / Math.max(img.width, img.height))
  const w = Math.round(img.width * k)
  const h = Math.round(img.height * k)
  const src = document.createElement('canvas')
  src.width = w
  src.height = h
  src.getContext('2d').drawImage(img, 0, 0, w, h)

  const seg = await getSegmenter()
  const result = seg.segment(src)
  const mask = result.confidenceMasks[result.confidenceMasks.length - 1]
  const mw = mask.width
  const mh = mask.height
  const conf = mask.getAsFloat32Array()
  // Which channel is the person: the middle of a portrait is the person.
  const mid = conf[Math.floor(mh / 2) * mw + Math.floor(mw / 2)]
  const person = mid >= 0.5 ? (v) => v : (v) => 1 - v
  // The mask at its own size, as alpha, then scaled up smoothly over the photo.
  const m = document.createElement('canvas')
  m.width = mw
  m.height = mh
  const mctx = m.getContext('2d')
  const md = mctx.createImageData(mw, mh)
  for (let i = 0; i < mw * mh; i++) {
    const p = person(conf[i])
    const a = Math.max(0, Math.min(1, (p - 0.3) / 0.4)) // soft edge between 0.3 and 0.7
    md.data[i * 4 + 3] = Math.round(a * 255)
  }
  mctx.putImageData(md, 0, 0)
  result.close?.()

  // Where the person is, at the size looked at.
  const look = document.createElement('canvas')
  look.width = w
  look.height = h
  const lo = look.getContext('2d')
  lo.drawImage(m, 0, 0, w, h)
  const px = lo.getImageData(0, 0, w, h).data
  let x0 = w, y0 = h, x1 = 0, y1 = 0
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (px[(y * w + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  if (x1 <= x0 || y1 <= y0) throw new Error('no person found')
  const cw = x1 - x0 + 1
  const ch = y1 - y0 + 1
  // The crop in the original photo, kept at up to MAX_OUT on its longest side.
  const r = img.width / w
  const s = Math.min(r, MAX_OUT / Math.max(cw, ch))
  const fin = document.createElement('canvas')
  fin.width = Math.round(cw * s)
  fin.height = Math.round(ch * s)
  const f = fin.getContext('2d')
  // The mask, its soft edge kept in step with the larger size.
  f.filter = `blur(${(1.2 * s).toFixed(2)}px)`
  f.drawImage(m, (x0 / w) * mw, (y0 / h) * mh, (cw / w) * mw, (ch / h) * mh, 0, 0, fin.width, fin.height)
  f.filter = 'none'
  f.globalCompositeOperation = 'source-in'
  f.drawImage(img, x0 * r, y0 * r, cw * r, ch * r, 0, 0, fin.width, fin.height)
  // WebP keeps it small enough to stay saved on the phone (PNG where WebP is not made).
  const webp = fin.toDataURL('image/webp', 0.92)
  return webp.startsWith('data:image/webp') ? webp : fin.toDataURL('image/png')
}
