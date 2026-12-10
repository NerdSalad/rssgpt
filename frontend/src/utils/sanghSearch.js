/**
 * The swayamsevak feed's search: a word finds the stories that say it in other
 * words too. "100" finds the Sangh's centenary ("सौ वर्ष", "शताब्दी", "1925",
 * its founding), "bhagwat" finds "भागवत", "shakha" finds "शाखा".
 *
 * Every word typed must match (in the headline, summary or tags), by itself or
 * by one of its group's words. Short words match whole only ("सौ वर्ष", never
 * "सौहार्द"). Filler words ("saal", "ke", "of") are dropped when others remain.
 */

// Each group: the words that find one another. A string is matched whole-word.
const GROUPS = [
  // The centenary: a hundred years since 1925, the founding and its founder.
  ['100', 'सौ', 'सौ वर्ष', 'सौ वर्षों', 'सौ साल', 'सौ बरस', '100 वर्ष', '100 साल', 'शताब्दी', 'शताब्दि', 'शतक', 'शतवर्ष', 'sau', 'shatabdi', 'shatabdi varsh', 'centenary', 'century', 'hundred', '1925', 'संघ की स्थापना', 'sthapana', 'हेडगेवार', 'hedgewar', 'डॉक्टर जी'],
  ['इतिहास', 'ऐतिहासिक', 'itihas', 'itihaas', 'history', 'historic'],
  ['भागवत', 'सरसंघचालक', 'bhagwat', 'bhagvat', 'sarsanghchalak', 'मोहन जी'],
  ['शाखा', 'शाखाओं', 'shakha', 'shakhas'],
  ['संघ', 'आरएसएस', 'स्वयंसेवक', 'sangh', 'rss', 'swayamsevak', 'swayamsevaks'],
  ['हिंदू', 'हिन्दू', 'हिंदुत्व', 'hindu', 'hindutva'],
  ['विजयादशमी', 'दशहरा', 'vijayadashami', 'dussehra', 'dasara'],
  ['स्वदेशी', 'swadeshi', 'आत्मनिर्भर', 'atmanirbhar'],
  ['कुटुंब', 'कुटुम्ब', 'परिवार', 'kutumb', 'parivar', 'family'],
  ['पर्यावरण', 'paryavaran', 'environment', 'प्रकृति'],
  ['समरसता', 'samrasta', 'सद्भाव', 'harmony'],
  ['राम', 'श्रीराम', 'ram', 'shriram', 'अयोध्या', 'ayodhya'],
  ['योग', 'yoga', 'yog'],
  ['सेवा', 'seva', 'service'],
  ['राष्ट्र', 'देश', 'भारत', 'rashtra', 'desh', 'bharat', 'nation', 'india'],
  ['युवा', 'yuva', 'youth', 'नौजवान'],
  ['महिला', 'मातृशक्ति', 'mahila', 'women', 'नारी'],
]

// Dropped when the query has other words: they only connect them.
const FILLER = new Set(['saal', 'sal', 'varsh', 'varsho', 'years', 'year', 'baras', 'ke', 'ki', 'ka', 'ko', 'me', 'mein', 'se', 'aur', 'of', 'the', 'and', 'in', 'के', 'की', 'का', 'को', 'में', 'से', 'और', 'वर्ष', 'साल', 'बरस'])

const DEV_DIGITS = '०१२३४५६७८९'
export const norm = (s) => String(s || '').toLowerCase().replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d))).replace(/\s+/g, ' ')

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Whole word: no letter, mark or digit right before or after (no lookbehind: older iPhones lack it).
const whole = (w) => new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{N}])${esc(norm(w))}(?![\\p{L}\\p{M}\\p{N}])`, 'u')

const BY_WORD = new Map()
GROUPS.forEach((g) => {
  const res = g.map(whole)
  g.forEach((w) => BY_WORD.set(norm(w), res))
})

/** The query as a list of tests, each a list of patterns any of which may match. */
export function sanghQuery(query) {
  const q = norm(query).trim()
  if (!q) return []
  // The whole query a group word ("100 साल", "shatabdi varsh"): that group alone.
  if (BY_WORD.has(q)) return [BY_WORD.get(q)]
  let words = q.split(' ').filter(Boolean)
  const kept = words.filter((w) => !FILLER.has(w))
  if (kept.length) words = kept
  return words.map((w) => BY_WORD.get(w) || [new RegExp(esc(w), 'u')])
}

/** Whether a story matches every test of the query (sanghQuery). */
export function sanghMatches(story, tests) {
  if (!tests.length) return true
  const hay = norm(`${story.headline || ''} ${story.summary || ''} ${(story.tags || []).join(' ')}`)
  return tests.every((any) => any.some((re) => re.test(hay)))
}
