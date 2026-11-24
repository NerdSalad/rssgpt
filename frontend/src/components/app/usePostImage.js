import { useEffect, useRef, useState } from 'react'
import { drawPostImage } from '../../utils/postImage'
import { cardLeaders } from '../../data/bjpLeaders'

/**
 * The post drawn on the image card (utils/postImage.js), kept ready as a PNG
 * file for a click to download or share: a share must start inside the click,
 * with nothing awaited first. Draws only while `active`, and again whenever
 * the words, the look or the writer change.
 */
export default function usePostImage({ active, post, look, author, role, photo = '', bjp = null, sanghTemplate = 'classic' }) {
  const canvasRef = useRef(null)
  const [file, setFile] = useState(null)
  const headline = post?.headline || ''
  const text = post?.text || ''
  const tags = (post?.tags || []).join(' ')
  const card = post?.imageCard
  const id = post?.id
  const sangh = Boolean(post?.sangh)
  // The BJP card's template and leaders (data/bjpLeaders.js), as one key for the effect.
  const bjpKey = bjp ? JSON.stringify(bjp) : ''

  useEffect(() => {
    if (!active || !text || !canvasRef.current) return undefined
    let live = true
    setFile(null)
    const paras = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
    const rest = headline ? paras : paras.slice(1)
    // The Sangh's card carries the headline (the couplet) alone, and the
    // writer's photo when there is one.
    const bodyFor = Promise.resolve(sangh ? '' : rest.join('\n'))
    const opts = (body) => ({
      headline: headline || paras[0] || '',
      body,
      hashtags: tags ? tags.split(' ') : [],
      party: sangh ? 'sangh' : 'bjp',
      look,
      card: card || {},
      author: author || '',
      role: role || '',
      photo,
      ...(sangh ? { template: sanghTemplate } : !bjp ? {} : { template: bjp.template, ...cardLeaders(bjp.front, bjp.team) }),
    })
    // On screen, with no photo yet, the card shows where it goes ("add your
    // photo"); the file to share is drawn apart, without that.
    bodyFor.then((body) => live && canvasRef.current && drawPostImage(canvasRef.current, { ...opts(body), placeholder: !photo })
      .then(async () => {
        if (photo) return canvasRef.current
        const off = document.createElement('canvas')
        await drawPostImage(off, opts(body))
        return off
      }))
      .then((c) => new Promise((resolve) => (live && c ? c.toBlob(resolve, 'image/png') : resolve(null))))
      .then((blob) => {
        if (live && blob) setFile(new File([blob], `rssgpt-post-${id || 'new'}-${look}.png`, { type: 'image/png' }))
      })
    return () => {
      live = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- bjp is read through bjpKey
  }, [active, headline, text, tags, card, look, author, role, id, sangh, photo, bjpKey, sanghTemplate])

  return { canvasRef, file }
}
