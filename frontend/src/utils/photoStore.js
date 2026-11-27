/** The writer's photo (background removed), kept on this device per account. */
const key = (userId) => `rssgpt.photo.${userId || 'me'}`

export function savedPhoto(userId) {
  try {
    return localStorage.getItem(key(userId)) || ''
  } catch {
    return ''
  }
}

export function savePhoto(userId, dataUrl) {
  try {
    if (dataUrl) localStorage.setItem(key(userId), dataUrl)
    else localStorage.removeItem(key(userId))
  } catch {
    // Too large for this browser's storage, or storage off: it lasts this visit.
  }
}

/**
 * The name and role the writer puts on the image card, in place of the
 * account's (a guest's card can carry the writer's own name). Per account,
 * on this device. Each is null while not changed: the account's is used.
 */
const whoKey = (userId) => `rssgpt.cardName.${userId || 'me'}`

export function savedCardWho(userId) {
  try {
    const v = JSON.parse(localStorage.getItem(whoKey(userId)) || 'null')
    if (v && typeof v === 'object') {
      const str = (x) => (typeof x === 'string' ? x : '')
      return {
        name: typeof v.name === 'string' ? v.name : null,
        role: typeof v.role === 'string' ? v.role : null,
        // Social handles shown on the BJP card's footer (each optional).
        x: str(v.x), facebook: str(v.facebook), instagram: str(v.instagram),
      }
    }
  } catch { /* the account's */ }
  return { name: null, role: null, x: '', facebook: '', instagram: '' }
}

export function saveCardWho(userId, who) {
  try {
    localStorage.setItem(whoKey(userId), JSON.stringify(who))
  } catch { /* lasts this visit */ }
}
