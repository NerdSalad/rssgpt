/**
 * The Sangh feed's order: shuffled anew every time the site is opened or
 * refreshed and at every log-in or sign-up, so the feed reads fresh each visit;
 * steady within one visit (paging, opening a story and coming back keep the
 * same order). Held in memory only: a page load starts a new order.
 */
const fresh = () => Math.floor(Math.random() * 2 ** 31) || 1
let current = fresh()

/** A new order; called whenever a session starts. */
export function newFeedSeed() {
  current = fresh()
}

// A number from the seed and an id: the same pair always gives the same. The id is
// hashed (FNV-1a), then the seed is mixed in and the result scrambled (the
// murmur3 finaliser). Starting FNV from the seed alone gave only a few dozen
// different orders for a few hundred seeds, so two visits often looked the same.
function rank(s, id) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= s
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return h >>> 0
}

/** The list in this visit's order. */
export function shuffled(list) {
  const s = current
  return [...list].sort((a, b) => rank(s, String(a.id)) - rank(s, String(b.id)))
}
