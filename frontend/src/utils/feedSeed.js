/**
 * The Sangh feed's order: shuffled anew at every log-in or sign-up, so the
 * feed reads fresh each visit, and steady in between (paging and going back
 * keep the same order).
 */
const KEY = 'rssgpt.feedSeed'

/** A new order; called whenever a session starts. */
export function newFeedSeed() {
  try {
    localStorage.setItem(KEY, String(Math.floor(Math.random() * 2 ** 31)))
  } catch { /* storage unavailable: the order then changes each load */ }
}

let fallback = 0
function seed() {
  try {
    let v = localStorage.getItem(KEY)
    if (!v) {
      newFeedSeed()
      v = localStorage.getItem(KEY)
    }
    if (v) return Number(v) || 1
  } catch { /* below */ }
  fallback ||= Math.floor(Math.random() * 2 ** 31) || 1
  return fallback
}

// A number from the seed and an id (FNV-1a): the same pair always gives the same.
function rank(s, id) {
  let h = 2166136261 ^ s
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** The list in this session's order. */
export function shuffled(list) {
  const s = seed()
  return [...list].sort((a, b) => rank(s, String(a.id)) - rank(s, String(b.id)))
}
