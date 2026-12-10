// In-browser stand-in for the backend, used while VITE_API_MOCK is on.
// Shapes here are the contract the UI expects; adjust src/api/* (not the pages)
// if the real backend differs.
//
// Test OTP: 123456. Every sample is marked [Sample] / [नमूना].

import { ApiError } from './client'

const POSTS_KEY = 'rssgpt.mock.posts'
const USER_KEY = 'rssgpt.mock.user'
const QUOTA_KEY = 'rssgpt.mock.quota'
const DAILY_LIMIT = 5
export const MOCK_OTP = '123456'
export const RESEND_SECONDS = 30

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key)
    return v ? JSON.parse(v) : fallback
  } catch {
    return fallback
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Mock data is best-effort.
  }
}

const today = () => new Date().toISOString().slice(0, 10)

// ─── Auth ───────────────────────────────────────────────────────────────

export async function sendOtp({ channel, value }) {
  await wait(600)
  if (!value) throw new ApiError('Enter a value', { status: 422 })
  return { sent: true, channel, delivery: channel === 'phone' ? 'sms' : 'email', resendAfter: RESEND_SECONDS }
}

export async function verifyOtp({ channel, value, code }) {
  await wait(700)
  if (code !== MOCK_OTP) throw new ApiError('Invalid code', { status: 400, code: 'invalid_otp' })
  const existing = load(USER_KEY, null)
  const user = existing && existing[channel] === value
    ? existing
    : { id: 'u_' + Date.now(), [channel]: value, profileComplete: false }
  save(USER_KEY, user)
  return { token: 'mock.' + user.id, user }
}

export async function googleLogin() {
  await wait(700)
  const user = load(USER_KEY, null) || { id: 'u_g' + Date.now(), email: 'you@example.com', name: '', profileComplete: false }
  save(USER_KEY, user)
  return { token: 'mock.' + user.id, user }
}

/** Any id and password: a finished profile, so the app (and the Scheduler) can be tried locally. */
export async function passwordLogin({ identifier }) {
  await wait(400)
  const id = (identifier || '').trim()
  const user = {
    id: 'u_local', name: 'विक्रम आर्यावर्त', state: 'Madhya Pradesh', city: 'Bhopal', role: 'mandal_adhyaksh',
    email: id.includes('@') ? id : 'local@rssgpt.in', phone: id.includes('@') ? '9826041721' : id || '9826041721',
    profileComplete: true, canSchedule: true,
  }
  save(USER_KEY, user)
  return { token: 'mock.' + user.id, user }
}

/** A guest of either side, as the real /auth/guest gives. */
export async function guestLogin({ audience = 'neta' } = {}) {
  await wait(400)
  const user = { id: 'u_guest_' + audience, name: '', isGuest: true, guestAudience: audience, profileComplete: true }
  save(USER_KEY, user)
  return { token: 'mock.' + user.id, user }
}

export async function me() {
  await wait(150)
  const user = load(USER_KEY, null)
  if (!user) throw new ApiError('Not signed in', { status: 401 })
  return user
}

export async function updateProfile(patch) {
  await wait(500)
  const user = { ...load(USER_KEY, {}), ...patch }
  user.profileComplete = Boolean(user.role && user.state && user.name?.trim() && user.phone && user.email)
  save(USER_KEY, user)
  return user
}

// ─── Quota ──────────────────────────────────────────────────────────────

function quotaState() {
  const q = load(QUOTA_KEY, null)
  return q && q.day === today() ? q : { day: today(), used: 0 }
}

export async function getQuota() {
  await wait(150)
  const q = quotaState()
  return { remaining: Math.max(0, DAILY_LIMIT - q.used), limit: DAILY_LIMIT }
}

// ─── News ───────────────────────────────────────────────────────────────

const STORIES = [
  { id: 's1', category: 'culture', issue: 'ram-mandir', time: '07:40',
    en: { headline: '[Sample headline] Ayodhya Deepotsav lights up the Saryu ghats', source: '[News outlet]' },
    hi: { headline: '[नमूना शीर्षक] अयोध्या दीपोत्सव से सरयू के घाट जगमगाए', source: '[समाचार स्रोत]' } },
  { id: 's2', category: 'national', issue: 'national-security', time: '08:15',
    en: { headline: '[Sample headline] Soldiers honoured for bravery in high-altitude rescue', source: '[News outlet]' },
    hi: { headline: '[नमूना शीर्षक] ऊँचाई पर बचाव अभियान के लिए जवानों का शौर्य सम्मान', source: '[समाचार स्रोत]' } },
  { id: 's3', category: 'state', issue: 'seva', time: '09:02',
    en: { headline: '[Sample headline] Free health seva camp serves 3,000 villagers', source: '[News outlet]' },
    hi: { headline: '[नमूना शीर्षक] निःशुल्क स्वास्थ्य सेवा शिविर में 3,000 ग्रामीणों का इलाज', source: '[समाचार स्रोत]' } },
  { id: 's4', category: 'state', issue: 'swadeshi', time: '10:30',
    en: { headline: '[Sample headline] Swadeshi mela brings 400 local artisans together', source: '[News outlet]' },
    hi: { headline: '[नमूना शीर्षक] स्वदेशी मेले में 400 स्थानीय कारीगर एक साथ', source: '[समाचार स्रोत]' } },
  { id: 's5', category: 'culture', issue: 'sanatan', time: '11:05',
    en: { headline: '[Sample headline] Lakhs join Yoga Day sessions across the country', source: '[News outlet]' },
    hi: { headline: '[नमूना शीर्षक] योग दिवस पर देश भर में लाखों लोग जुड़े', source: '[समाचार स्रोत]' } },
]

export async function getStories({ category, issue, lang = 'hi' } = {}) {
  await wait(400)
  return STORIES
    .filter((s) => !category || category === 'all' || s.category === category)
    .filter((s) => !issue || s.issue === issue)
    .map((s) => ({
      id: s.id, category: s.category, issue: s.issue, time: s.time, ...(s[lang] || s.en),
      summary: '', tag: '', contentType: 'news', date: new Date(),
    }))
}

export async function getStory(id, lang = 'hi') {
  await wait(250)
  const s = STORIES.find((x) => x.id === id) || STORIES[0]
  const v = s[lang] || s.en
  const summary = lang === 'hi'
    ? `${v.headline}। [नमूना सारांश] यह ख़बर का विस्तृत सारांश है जो असली बैकएंड से आता है: किसने क्या कहा, कब और कहाँ, और इसके पीछे का संदर्भ।`
    : `${v.headline}. [Sample summary] The full summary of the story comes from the real backend: who said what, when and where, and the context behind it.`
  return {
    id: s.id, category: s.category, issue: s.issue, time: s.time, ...v,
    description: '', summary, contentType: 'news', date: new Date(), tenant: 'bjp', sourceUrl: '',
  }
}

// ─── Generation ─────────────────────────────────────────────────────────

const SAMPLE = {
  en: {
    short: '[Sample] Lakhs of diyas on the Saryu ghats tonight. Ayodhya shows the world what faith, seva and unity look like when a whole society comes together. Jai Shree Ram.',
    long: '[Sample] Tonight lakhs of diyas lit up the Saryu ghats in Ayodhya.\n\nThis is not just a festival of lights. It is a whole society coming together, volunteers, families and sevaks side by side, keeping a tradition alive for the next generation.\n\nThis is the Bharat we are building: proud of its roots, open to the world.\n\nJai Shree Ram.',
    tags: ['#Deepotsav', '#Ayodhya', '#JaiShreeRam'],
  },
  hi: {
    short: '[नमूना] आज सरयू के घाटों पर लाखों दीये जले। अयोध्या ने दिखाया कि जब पूरा समाज साथ आता है तो आस्था, सेवा और एकता कैसी दिखती है। जय श्री राम।',
    long: '[नमूना] आज अयोध्या में सरयू के घाट लाखों दीयों से जगमगा उठे।\n\nयह सिर्फ़ रोशनी का पर्व नहीं है। यह पूरे समाज का एक साथ आना है: स्वयंसेवक, परिवार और सेवक कंधे से कंधा मिलाकर, अगली पीढ़ी के लिए परंपरा को जीवित रखते हुए।\n\nयही वह भारत है जिसे हम बना रहे हैं: अपनी जड़ों पर गर्व, पूरी दुनिया के लिए खुला।\n\nजय श्री राम।',
    tags: ['#दीपोत्सव', '#अयोध्या', '#जय_श्री_राम'],
  },
}

export async function generatePost({ storyId, platform = 'x', tone, voice, language = 'hi', issue }) {
  const q = quotaState()
  if (q.used >= DAILY_LIMIT) throw new ApiError('Daily limit reached', { status: 429, code: 'quota_exceeded' })
  await wait(1800)
  save(QUOTA_KEY, { ...q, used: q.used + 1 })
  const s = SAMPLE[language] || SAMPLE.en
  const story = STORIES.find((x) => x.id === storyId) || STORIES[0]
  const post = {
    id: 'p_' + Date.now(),
    storyId: story.id,
    headline: (story[language] || story.en).headline,
    platform, tone, voice, language, issue,
    text: platform === 'x' ? s.short : s.long,
    tags: s.tags,
    sources: [{ label: (story[language] || story.en).source, url: '#' }, { label: language === 'hi' ? '[रिपोर्ट का नाम]' : '[Report name]', url: '#' }],
    status: 'draft',
    createdAt: new Date().toISOString(),
  }
  save(POSTS_KEY, [post, ...load(POSTS_KEY, [])])
  return post
}

export async function refinePost({ postId, instruction }) {
  await wait(1400)
  const posts = load(POSTS_KEY, [])
  const i = posts.findIndex((p) => p.id === postId)
  if (i < 0) throw new ApiError('Post not found', { status: 404 })
  const p = posts[i]
  const shorter = /short|छोट/i.test(instruction)
  const text = shorter ? (SAMPLE[p.language] || SAMPLE.en).short : p.text
  posts[i] = { ...p, text }
  save(POSTS_KEY, posts)
  return posts[i]
}

// ─── Posts ──────────────────────────────────────────────────────────────

export async function listPosts({ status, q } = {}) {
  await wait(300)
  return load(POSTS_KEY, [])
    .filter((p) => !status || status === 'all' || p.status === status)
    .filter((p) => !q || (p.text + ' ' + (p.headline || '')).toLowerCase().includes(q.toLowerCase()))
}

export async function updatePost(id, patch) {
  await wait(200)
  const posts = load(POSTS_KEY, [])
  const i = posts.findIndex((p) => p.id === id)
  if (i < 0) throw new ApiError('Post not found', { status: 404 })
  posts[i] = { ...posts[i], ...patch }
  save(POSTS_KEY, posts)
  return posts[i]
}

export async function deletePost(id) {
  await wait(200)
  save(POSTS_KEY, load(POSTS_KEY, []).filter((p) => p.id !== id))
  return null
}

// ─── Preference questions ───────────────────────────────────────────────
// Same shape src/api/index.js maps the backend's into. Answers are the English
// option text, as on the backend.

const ANSWERS_KEY = 'rssgpt.mock.answers'

const q = (id, en, hi, options, order, required = false) => ({
  id,
  text: { en, hi },
  options: options.map(([oe, oh]) => ({ value: oe, en: oe, hi: oh })),
  def: options[0][0],
  required,
  order,
})

const PARTY_QUESTIONS = [
  q('party_bjp_q1', '[Sample] What should a post about the party focus on?', '[नमूना] पार्टी पर पोस्ट किस पर केंद्रित हो?',
    [['Development and good governance', 'विकास और सुशासन'], ['Nationalism and national security', 'राष्ट्रवाद और राष्ट्र सुरक्षा']], 1),
  q('party_bjp_q3', '[Sample] How should you answer the opposition?', '[नमूना] विपक्ष को कैसे जवाब दें?',
    [['With facts and the record', 'तथ्यों और रिकॉर्ड से'], ['Sharply, with a counter-question', 'तीखे सवाल से']], 3),
  q('party_bjp_q5', '[Sample] How much energy should a post carry?', '[नमूना] पोस्ट में कितना जोश हो?',
    [['Calm and confident', 'शांत और आत्मविश्वासी'], ['High energy', 'पूरा जोश']], 5),
  q('party_bjp_q10', '[Sample] Your overall stance', '[नमूना] आपका कुल रुख़',
    [['Firm supporter', 'पक्का समर्थक'], ['Supportive, with balance', 'संतुलित समर्थक']], 10, true),
]

const positionQuestions = (group) =>
  [1, 2, 3, 4, 5].map((n) =>
    q(`pos_bjp_${group.toLowerCase().replace(/\s+/g, '_')}_q${n}`, `[Sample] ${group} question ${n}`, `[नमूना] ${group} प्रश्न ${n}`,
      [['Local work first', 'पहले स्थानीय काम'], ['The national picture', 'राष्ट्रीय तस्वीर']], n),
  )

export async function getPartyQuestions() {
  await wait(200)
  return PARTY_QUESTIONS
}

export async function getPositionQuestions(group) {
  await wait(200)
  return group ? positionQuestions(group) : []
}

export async function getMyAnswers() {
  await wait(150)
  return load(ANSWERS_KEY, {})
}

export async function saveAnswers(_userId, answers) {
  await wait(300)
  save(ANSWERS_KEY, { ...load(ANSWERS_KEY, {}), ...answers })
  return null
}
