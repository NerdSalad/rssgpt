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
