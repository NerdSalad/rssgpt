// Who is writing: a politician ('neta': party news, as before) or a
// swayamsevak ('sangh': stories from the Sarsanghchalak's speeches).
// Remembered on this device; asked again after every sign-in.
export const AUDIENCES = ['neta', 'sangh']
const KEY = 'rss.audience'
const ASK = 'rss.askAudience'

export function readAudience() {
  try {
    const v = localStorage.getItem(KEY)
    return AUDIENCES.includes(v) ? v : 'neta'
  } catch {
    return 'neta'
  }
}

/** Where a signed-in user lands: a neta on the hot issues, a swayamsevak on Write (it has no Issues tab). */
export function homePath(user) {
  const side = user?.isGuest ? user.guestAudience || 'neta' : readAudience()
  return side === 'neta' ? '/topics' : '/write'
}

export function saveAudience(v) {
  try {
    localStorage.setItem(KEY, v)
  } catch {
    // This visit only.
  }
}

/** Set on sign-in: the app asks once the sign-in curtain has lifted. */
export function markAskAudience() {
  try {
    sessionStorage.setItem(ASK, '1')
  } catch {
    // Not asked; the default stands.
  }
}

export function takeAskAudience() {
  try {
    const v = sessionStorage.getItem(ASK) === '1'
    sessionStorage.removeItem(ASK)
    return v
  } catch {
    return false
  }
}

export function peekAskAudience() {
  try {
    return sessionStorage.getItem(ASK) === '1'
  } catch {
    return false
  }
}
