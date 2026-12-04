// Small JPEG previews (base64, about 40 KB each) of the card and its slides, sent with a saved or shared
// image's event so the team's monitor shows what the writer actually made (see backend/api/v1/track.py).
const WIDTH = 480

async function toBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** One File or Blob of an image to its small base64 JPEG ('' if it cannot be drawn). */
export async function cardThumb(file) {
  try {
    const bmp = await createImageBitmap(file)
    const c = document.createElement('canvas')
    c.width = WIDTH
    c.height = Math.round((bmp.height / bmp.width) * WIDTH)
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close?.()
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.72))
    c.width = 0
    c.height = 0
    return blob ? await toBase64(blob) : ''
  } catch {
    return ''
  }
}

/** The previews of several images (up to three), leaving out any that could not be made. */
export async function cardThumbs(files) {
  const out = []
  for (const f of files.filter(Boolean).slice(0, 3)) {
    const t = await cardThumb(f)
    if (t) out.push(t)
  }
  return out
}
