import { useEffect, useRef, useState } from 'react'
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

  useEffect(() => {
    if (!active || !text || !canvasRef.current) return undefined
    let live = true
    setFile(null)
    const paras = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
    drawPostImage(canvasRef.current, {
      headline: headline || paras[0] || '',
      body: (headline ? paras : paras.slice(1)).join('\n'),
      hashtags: tags ? tags.split(' ') : [],
      party: 'bjp',
      look,
      card: card || {},
      author: author || '',
      role: role || '',
    })
      .then(() => new Promise((resolve) => canvasRef.current?.toBlob(resolve, 'image/png')))
      .then((blob) => {
        if (live && blob) setFile(new File([blob], `rssgpt-post-${id || 'new'}-${look}.png`, { type: 'image/png' }))
      })
    return () => {
      live = false
    }
  }, [active, headline, text, tags, card, look, author, role, id])

  return { canvasRef, file }
}
