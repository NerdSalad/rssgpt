/**
 * The leaders a writer can put on the BJP's image card: two in front (both
 * required) and up to four in the round photos. Grouped national, Uttar
 * Pradesh and Madhya Pradesh, as the team listed them.
 *
 * Each has a waist-up cut-out (public/leaders/<slug>.webp, background removed)
 * for the front, and a square face crop (public/post-card/leaders/<slug>.webp)
 * for the round photos. Sources in public/post-card/leaders/CREDITS.txt.
 */
export const BJP_REGIONS = ['national', 'up', 'mp']

// `late`: no longer with us; the picker says "स्व." before the name.
export const BJP_LEADERS = [
  // National
  { slug: 'modi', region: 'national', hi: 'नरेन्द्र मोदी', en: 'Narendra Modi' },
  { slug: 'shah', region: 'national', hi: 'अमित शाह', en: 'Amit Shah' },
  { slug: 'nabin', region: 'national', hi: 'नितिन नबीन', en: 'Nitin Nabin' },
  { slug: 'rajnath', region: 'national', hi: 'राजनाथ सिंह', en: 'Rajnath Singh' },
  { slug: 'nadda', region: 'national', hi: 'जे. पी. नड्डा', en: 'J. P. Nadda' },
  { slug: 'gadkari', region: 'national', hi: 'नितिन गडकरी', en: 'Nitin Gadkari' },
  { slug: 'shivraj', region: 'national', hi: 'शिवराज सिंह चौहान', en: 'Shivraj Singh Chouhan' },
  { slug: 'vajpayee', region: 'national', hi: 'अटल बिहारी वाजपेयी', en: 'Atal Bihari Vajpayee', late: true },
  // Uttar Pradesh
  { slug: 'yogi', region: 'up', hi: 'योगी आदित्यनाथ', en: 'Yogi Adityanath' },
  { slug: 'keshav-maurya', region: 'up', hi: 'केशव प्रसाद मौर्य', en: 'Keshav Prasad Maurya' },
  { slug: 'brajesh-pathak', region: 'up', hi: 'ब्रजेश पाठक', en: 'Brajesh Pathak' },
  { slug: 'pankaj-chaudhary', region: 'up', hi: 'पंकज चौधरी', en: 'Pankaj Chaudhary' },
  // Madhya Pradesh
  { slug: 'mohan-yadav', region: 'mp', hi: 'मोहन यादव', en: 'Mohan Yadav' },
  { slug: 'scindia', region: 'mp', hi: 'ज्योतिरादित्य सिंधिया', en: 'Jyotiraditya Scindia' },
  { slug: 'ns-tomar', region: 'mp', hi: 'नरेन्द्र सिंह तोमर', en: 'Narendra Singh Tomar' },
  { slug: 'vijayvargiya', region: 'mp', hi: 'कैलाश विजयवर्गीय', en: 'Kailash Vijayvargiya' },
  { slug: 'rajendra-shukla', region: 'mp', hi: 'राजेन्द्र शुक्ल', en: 'Rajendra Shukla' },
  { slug: 'narottam', region: 'mp', hi: 'नरोत्तम मिश्रा', en: 'Narottam Mishra' },
  { slug: 'pradyuman-tomar', region: 'mp', hi: 'प्रद्युम्न सिंह तोमर', en: 'Pradyuman Singh Tomar' },
  { slug: 'bharat-kushwah', region: 'mp', hi: 'भारत सिंह कुशवाह', en: 'Bharat Singh Kushwah' },
  { slug: 'kansana', region: 'mp', hi: 'एदल सिंह कंषाना', en: 'Aidal Singh Kansana' },
  { slug: 'narendra-kushwah', region: 'mp', hi: 'नरेन्द्र सिंह कुशवाह', en: 'Narendra Singh Kushwah' },
  { slug: 'lal-singh-arya', region: 'mp', hi: 'लाल सिंह आर्य', en: 'Lal Singh Arya' },
  { slug: 'shivmangal-tomar', region: 'mp', hi: 'शिवमंगल सिंह तोमर', en: 'Shivmangal Singh Tomar' },
  { slug: 'sandhya-ray', region: 'mp', hi: 'संध्या राय', en: 'Sandhya Ray' },
  { slug: 'rakesh-shukla', region: 'mp', hi: 'राकेश शुक्ला', en: 'Rakesh Shukla' },
  { slug: 'ambrish-sharma', region: 'mp', hi: 'अम्बरीश शर्मा (गुड्डू)', en: 'Ambrish Sharma (Guddu)' },
  { slug: 'pradeep-agrawal', region: 'mp', hi: 'प्रदीप अग्रवाल', en: 'Pradeep Agrawal' },
]

const BY_SLUG = Object.fromEntries(BJP_LEADERS.map((l) => [l.slug, l]))
export const bjpLeader = (slug) => BY_SLUG[slug] || null

/** The name as the picker shows it, "स्व." / "Late" before those no longer with us. */
export function bjpLeaderName(l, lang = 'hi') {
  if (!l) return ''
  const n = lang === 'en' ? l.en : l.hi
  return l.late ? `${lang === 'en' ? 'Late' : 'स्व.'} ${n}` : n
}

// The writer picks 'classic', 'banner' or 'stage'; 'mirror' and 'poster' are kept for saved choices.
export const BJP_TEMPLATES = ['classic', 'banner', 'stage', 'mirror', 'poster']
export const BJP_PICKABLE = ['classic', 'banner', 'stage']
// The templates with one look (the light one): no dark / light switch.
// 'attack' is the card for a story about the opposition (utils/postImage.js drawAttack): never
// picked or saved, it takes the place of the writer's choice on such a story.
export const ONE_LOOK = ['banner', 'stage', 'attack']
export const OPPOSITION_PARTIES = ['congress', 'samajwadi', 'jansuraaj']
export const DEFAULT_FRONT = ['modi', 'shah']
export const DEFAULT_TEAM = ['yogi', 'vajpayee', 'rajnath']
export const MAX_TEAM = 4
// The stage card: its leaders are set (STAGE_FIXED); the writer adds up to two.
export const MAX_TEAM_STAGE = 2
export const maxTeam = (template) => (template === 'stage' ? MAX_TEAM_STAGE : MAX_TEAM)

// The photo in a big circle: the same face-centred square as the small ones
// (public/post-card/leaders, framed like a profile picture).
const bigPhoto = (s) => `/post-card/leaders/${s}.webp`

/**
 * The image paths for the card: the main leaders (0 to 2, each in a big
 * circle; none puts the lotus large instead), and the small round photos.
 * `front` holds two slots, a slug or '' (none).
 */
export function cardLeaders(front, team) {
  const chosen = (Array.isArray(front) ? front : DEFAULT_FRONT).slice(0, 2).filter((s) => BY_SLUG[s])
  return {
    front: chosen.map(bigPhoto),
    team: (team || DEFAULT_TEAM).filter((s) => BY_SLUG[s] && !chosen.includes(s)).slice(0, MAX_TEAM).map((s) => `/post-card/leaders/${s}.webp`),
  }
}

/**
 * The banner's leaders: one large (the first front slot; none leaves it out) and up to
 * four in square tiles, each a waist-up cut-out (public/leaders), so a head can
 * rise out of its tile.
 */
export function bannerLeaders(front, team) {
  const main = [(Array.isArray(front) ? front : DEFAULT_FRONT)[0]].find((s) => BY_SLUG[s]) || ''
  return {
    front: main ? [`/leaders/${main}.webp`] : [],
    team: (team || DEFAULT_TEAM).filter((s) => BY_SLUG[s] && s !== main).slice(0, MAX_TEAM).map((s) => `/leaders/${s}.webp`),
  }
}

/**
 * The stage card's leaders: Modi ji in the middle tile (STAGE_MIDDLE), Yogi ji
 * and Amit Shah ji on his left, Rajnath Singh ji and Nitin Gadkari ji on his
 * right, always; the writer's own two (if any) at the two ends. Each a
 * waist-up cut-out (public/leaders).
 */
export const STAGE_MIDDLE = 'modi'
export const STAGE_FIXED = ['yogi', 'shah', 'rajnath', 'gadkari']
export const STAGE_SET = [STAGE_MIDDLE, ...STAGE_FIXED]
export function stageLeaders(team) {
  const own = (team || []).filter((s) => BY_SLUG[s] && !STAGE_SET.includes(s)).slice(0, MAX_TEAM_STAGE)
  const row = [own[0], ...STAGE_FIXED, own[1]].filter(Boolean)
  return { front: [`/leaders/${STAGE_MIDDLE}.webp`], team: row.map((s) => `/leaders/${s}.webp`) }
}

/**
 * Everything the card's drawing needs for a BJP template, as the app draws it: the template, its
 * leaders and its look (banner and stage have the light one only). The Scheduler's preview and its
 * server renderer use this too, so the cards they show and send are the app's current ones.
 */
export function bjpCardOptions(template, look = 'dark', front = DEFAULT_FRONT, team = DEFAULT_TEAM) {
  const one = ONE_LOOK.includes(template) ? 'light' : look
  if (template === 'stage') return { template, look: one, ...stageLeaders(team) }
  if (template === 'banner') return { template, look: one, ...bannerLeaders(front, team) }
  return { template: 'classic', look, ...cardLeaders(front, team) }
}

/**
 * The opposition card's leaders: none to four round photos top left (the BJP's mark then moves
 * right, utils/postImage.js drawAttack); none keeps the mark in the middle.
 */
export const attackLeaders = (team) => ({
  team: (team || []).filter((s) => BY_SLUG[s]).slice(0, MAX_TEAM).map((s) => `/post-card/leaders/${s}.webp`),
})

/** The writer's choice, kept on this device. */
const KEY = 'rssgpt.bjpCard'
export function savedCardChoice() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (v && Array.isArray(v.front) && Array.isArray(v.team)) {
      return {
        template: BJP_TEMPLATES.includes(v.template) ? v.template : 'classic',
        front: v.front.length === 2 && v.front.every((s) => s === '' || BY_SLUG[s]) ? v.front : DEFAULT_FRONT,
        team: v.team.filter((s) => BY_SLUG[s]).slice(0, MAX_TEAM),
        attackTeam: (Array.isArray(v.attackTeam) ? v.attackTeam : []).filter((s) => BY_SLUG[s]).slice(0, MAX_TEAM),
      }
    }
  } catch { /* storage unavailable: the defaults */ }
  return { template: 'classic', front: DEFAULT_FRONT, team: DEFAULT_TEAM, attackTeam: [] }
}
export function saveCardChoice(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* not kept; fine */ }
}
