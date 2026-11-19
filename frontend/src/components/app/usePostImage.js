import { useEffect, useRef, useState } from 'react'
import * as api from '../../api'
import { drawPostImage } from '../../utils/postImage'

/**
 * The post drawn on the image card (utils/postImage.js), kept ready as a PNG
 * file for a click to download or share: a share must start inside the click,
 * with nothing awaited first. Draws only while `active`, and again whenever
 * the words, the look or the writer change.
 */
export default function usePostImage({ active, post, look, author, role }) {
  const canvasRef = useRef(null)
  const [file, setFile] = useState(null)
  const headline = post?.headline || ''
  const text = post?.text || ''
  const tags = (post?.tags || []).join(' ')
  const card = post?.imageCard
  const id = post?.id
  const sangh = Boolean(post?.sangh)

  useEffect(() => {
    if (!active || !text || !canvasRef.current) return undefined
    let live = true
    setFile(null)
    const paras = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
    const rest = headline ? paras : paras.slice(1)
    // A Sangh post runs long: its body is cut down to fit the card (the
    // couplet stays as it is). Without the short text, its first paragraph.
    const bodyFor = sangh && id
      ? api.cardText(id).then((s) => s || rest.slice(0, 1).join('\n')).catch(() => rest.slice(0, 1).join('\n'))
      : Promise.resolve(rest.join('\n'))
    bodyFor.then((body) => live && canvasRef.current && drawPostImage(canvasRef.current, {
      headline: headline || paras[0] || '',
      body,
      hashtags: tags ? tags.split(' ') : [],
      party: sangh ? 'sangh' : 'bjp',
      look,
      card: card || {},
      author: author || '',
      role: role || '',
    }))
      .then(() => new Promise((resolve) => (live && canvasRef.current ? canvasRef.current.toBlob(resolve, 'image/png') : resolve(null))))
      .then((blob) => {
        if (live && blob) setFile(new File([blob], `rssgpt-post-${id || 'new'}-${look}.png`, { type: 'image/png' }))
      })
    return () => {
      live = false
    }
  }, [active, headline, text, tags, card, look, author, role, id, sangh])

  return { canvasRef, file }
}
