// Every backend call the UI makes. Pages import from here only, and get the
// shapes documented on each function; this file maps the FastAPI responses
// (backend/schemas/*) onto them.

import { getRefreshToken, request, setToken, USE_MOCK } from './client'
import * as mock from './mock'
import { track } from '../analytics/tracker.js'
import { LEADERS } from '../data/leaders'
import { regionName } from '../data/regions'
import { newFeedSeed } from '../utils/feedSeed'

export { ApiError, getToken } from './client'
export { USE_MOCK }

const CHANNELS = { phone: 'phone', email: 'email' }
const PURPOSES = { signup: 'signup_verify', login: 'login_verify' }

// ─── Mapping ────────────────────────────────────────────────────────────

/** Backend UserPublic -> the user object pages read. */
function toUser(u) {
  if (!u) return null
  return {
    id: u.id,
    name: u.full_name || '',
    phone: u.phone ? u.phone.replace(/^\+91/, '') : '',
    email: u.email || '',
    party: u.political_party || '',
    level: u.party_level || '',
    role: u.party_position || '',
    morchaPost: u.morcha_post || '',
    state: u.state || '',
    city: u.city || '',
    area: u.area || '',
    dob: u.date_of_birth || '',
    uiLang: u.ui_lang || '',
    preset: u.preset || '',
    profileComplete: Boolean(u.profile_complete),
    // "Continue as a BJP guest": reads and writes, but cannot copy or share.
    isGuest: Boolean(u.is_guest),
    // A guest's side: 'neta' (BJP) or 'sangh' (swayamsevak); fixed, never asked.
    guestAudience: u.is_guest ? (u.guest_audience === 'sangh' ? 'sangh' : 'neta') : '',
    // The Scheduler is open to this account: admins only while it is unfinished.
    canSchedule: Boolean(u.can_schedule) && !u.is_guest,
  }
}

/** Page profile fields -> backend UpdateProfileRequest. */
function toProfilePatch(p) {
  const out = {
    full_name: p.name,
    email: p.email,
    phone: p.phone,
    political_party: p.party,
    party_level: p.level,
    party_position: p.role,
    morcha_post: p.morchaPost,
    state: p.state,
    city: p.city,
    area: p.area,
    date_of_birth: p.dob,
    ui_lang: p.uiLang,
  }
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k]
  if (out.full_name === '') delete out.full_name // backend requires min length 1
  return out
}

const OPPOSITION = new Set(['congress', 'samajwadi'])
const SOURCE_LABELS = {
  bjp: { en: 'BJP', hi: 'भाजपा' },
  congress: { en: 'Congress', hi: 'कांग्रेस' },
  samajwadi: { en: 'Samajwadi Party', hi: 'समाजवादी पार्टी' },
  general: { en: 'General news', hi: 'आम ख़बर' },
}

/** Story filter in the app: whose feed it came from. */
export function storyCategory(tenantSlug) {
  if (tenantSlug === 'bjp') return 'own'
  if (OPPOSITION.has(tenantSlug)) return 'opposition'
  return 'general'
}

// Rough topic match for the issue filter: news carries no topic field, so
// the headline and description are matched against a few words per issue.
const ISSUE_WORDS = {
  'ram-mandir': ['राम', 'अयोध्या', 'मंदिर', 'ram ', 'ayodhya', 'mandir'],
  sanatan: ['सनातन', 'धर्म', 'हिंदू', 'पर्व', 'त्योहार', 'sanatan', 'dharma', 'hindu', 'festival'],
  'hindu-ekta': ['एकता', 'समरसता', 'जाति', 'ekta', 'samrasta', 'unity', 'caste'],
  ucc: ['समान नागरिक', 'ucc', 'यूसीसी', 'civil code'],
  'article-370': ['370', 'कश्मीर', 'kashmir', 'जम्मू'],
  swadeshi: ['स्वदेशी', 'आत्मनिर्भर', 'मेक इन', 'swadeshi', 'atmanirbhar', 'make in india', 'local'],
  'national-security': ['सेना', 'सुरक्षा', 'जवान', 'सीमा', 'army', 'security', 'border', 'soldier', 'आतंक'],
  seva: ['सेवा', 'राहत', 'शिविर', 'seva', 'relief', 'camp', 'संस्कृति', 'culture'],
  'ai-threat': ['डीपफ़ेक', 'डीपफेक', 'एआई', ' ai ', 'deepfake', 'फ़र्ज़ी वीडियो', 'फर्जी', 'भ्रामक', 'misinformation'],
  'foreign-funding': ['विदेशी', 'फ़ंडिंग', 'फंडिंग', 'fcra', 'एनजीओ', 'ngo', 'foreign', 'funding', 'सोरोस', 'soros'],
  // The opposition's lines of attack (data/issues.js NARRATIVES).
  delimitation: ['परिसीमन', 'delimitation'],
  'womens-reservation': ['महिला आरक्षण', 'नारी शक्ति वंदन', 'महिलाओं को आरक्षण', 'महिलाओं का आरक्षण', "women's reservation", 'women reservation', '33 प्रतिशत', '33%'],
  'jobs-prices': ['बेरोज़गार', 'बेरोजगार', 'रोज़गार', 'रोजगार', 'नौकरी', 'महँगाई', 'महंगाई', 'मंहगाई', 'मूल्यवृद्धि', 'unemployment', 'inflation', 'price rise'],
  'law-order': ['क़ानून व्यवस्था', 'कानून व्यवस्था', 'क़ानून-व्यवस्था', 'कानून-व्यवस्था', 'अपराध', 'गुंडा', 'गुण्डा', 'माफिया', 'दुष्कर्म', 'बलात्कार', 'हत्या', 'law and order', 'crime'],
  civic: ['सड़क', 'बिजली', 'पानी', 'नाली', 'सफ़ाई', 'सफाई', 'नगर निगम', 'नगर पालिका', 'निकाय चुनाव', 'अस्पताल', 'स्कूल', 'जलभराव', 'गड्ढ'],
  alliance: ['गठबंधन', 'सीट बँटवारा', 'सीट बंटवारा', 'सीट-बंटवारा', 'सीटों का बंटवारा', 'सीटों का बँटवारा', 'इंडी गठबंधन', 'alliance', 'seat sharing', 'seat-sharing'],
  promises: ['गारंटी', 'वादा', 'वादे', 'घोषणापत्र', 'घोषणा पत्र', 'संकल्प पत्र', 'झूठे वादे', 'guarantee', 'manifesto', 'promise'],
}

/** Topic filter on a mapped story (headline, summary, tag). */
export function storyMatchesIssue(story, issue) {
  const words = ISSUE_WORDS[issue]
  if (!words) return true
  const hay = `${story.headline} ${story.summary} ${story.tag}`.toLowerCase()
  return words.some((w) => hay.includes(w.toLowerCase()))
}

function matchesIssue(n, issue) {
  const words = ISSUE_WORDS[issue]
  if (!words) return true
  const hay = `${n.headline} ${n.description}`.toLowerCase()
  return words.some((w) => hay.includes(w.toLowerCase()))
}

const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })

function toStory(n, lang) {
  const when = n.published_at || n.created_at
  const scope = n.scope === 'state' ? 'state' : 'national'
  const region = scope === 'state' ? n.region || '' : ''
  const party = (SOURCE_LABELS[n.tenant_slug] || SOURCE_LABELS.general)[lang === 'en' ? 'en' : 'hi']
  return {
    id: n.id,
    headline: n.headline,
    // A state unit's story names its state: "भाजपा · मध्य प्रदेश".
    source: region ? `${party} · ${regionName(region, lang)}` : party,
    scope,
    region,
    time: when ? timeFmt.format(new Date(when.endsWith('Z') ? when : when + 'Z')) : '',
    category: storyCategory(n.tenant_slug),
    tenant: n.tenant_slug,
    sourceUrl: n.source_url || '',
    summary: n.summary || n.description || '',
    // How controversial (0 to 3, the topic card's heat): the feed's top story is the hottest of the day.
    heat: n.heat ?? null,
    tag: (n.tags || [])[0] || '',
    tags: n.tags || [],
    contentType: n.content_type || 'news',
    date: when ? new Date(when.endsWith('Z') ? when : when + 'Z') : null,
    // Who held the press conference or gave the speech (the main one).
    speaker: (lang === 'en' ? n.speaker?.en : n.speaker?.hi) || n.speaker?.hi || '',
    // The same in Hindi, for the image card (always Hindi).
    // An anchor is shown as the speaker, but no card names the anchor as who made a claim.
    speakerHi: n.speaker?.anchor ? '' : n.speaker?.hi || '',
  }
}

/** One story with everything needed to read it before writing about it. */
function toStoryDetail(n, lang) {
  const when = n.published_at || n.created_at
  return {
    ...toStory(n, lang),
    description: n.description || '',
    summary: n.summary || '',
    contentType: n.content_type || 'news',
    date: when ? new Date(when.endsWith('Z') ? when : when + 'Z') : null,
  }
}

const PLATFORM_IDS = { X: 'x', Instagram: 'instagram', WhatsApp: 'whatsapp', Facebook: 'facebook', Reddit: 'reddit' }

const isTagLine = (s) => {
  const words = s.trim().split(/\s+/)
  return words.length > 0 && words.every((w) => w.startsWith('#'))
}

/**
 * The generator stores "Headline\n\nBody…\n\n#tags" in one string. Split it so
 * the card can show the headline, the body and saffron hashtags separately.
 */
export function splitContent(content, { couplet = false } = {}) {
  const parts = String(content || '').trim().split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
  let tags = []
  if (parts.length > 1 && isTagLine(parts[parts.length - 1])) tags = parts.pop().split(/\s+/)
  let headline = ''
  // A topic-flow post opens with a couplet: two lines, kept as the headline.
  if (parts.length > 1 && (couplet || !parts[0].includes('\n')) && [...parts[0]].length <= 140) headline = parts.shift()
  return { headline, body: parts.join('\n\n'), tags }
}

const MAX_SOURCES = 3

function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** Up to three chips: the outside sources research used, then the videos retrieval drew on. */
function sourcesFor(meta, references) {
  const out = []
  const seen = new Set()
  const add = (label, url) => {
    if (!label || seen.has(label) || out.length >= MAX_SOURCES) return
    seen.add(label)
    out.push({ label, url: url || '' })
  }
  for (const claim of meta.research?.claims || []) {
    for (const url of claim.sources || []) add(domainOf(url), url)
  }
  // The source videos are internal: shown only in local development. The
  // backend leaves them out of production responses as well.
  if (import.meta.env.DEV) {
    for (const r of references || meta.retrieval_snapshot?.chunks || []) add(r.video_title, r.video_link)
  }
  return out
}

/** The leader slug a post was written in, recovered from the profile line the backend stored. */
function voiceSlug(profile) {
  const line = String(profile.voice || '')
  if (!line) return ''
  return LEADERS.find((l) => line.includes(l.name))?.slug || ''
}

/** Backend PostResponse -> the post object pages read. */
function toPost(p, references) {
  const meta = p.generation_meta || {}
  const profile = meta.profile_used || {}
  const { headline, body, tags } = splitContent(p.content, { couplet: Boolean(meta.topic_flow || meta.sangh) })
  const createdAt = p.created_at.endsWith('Z') ? p.created_at : p.created_at + 'Z'
  return {
    id: p.id,
    storyId: p.news_id,
    headline,
    text: body,
    // A Sangh post's text always ends with its tags (the server rewrites that
    // line on an edit, and a refine or version switch brings its own): read them there.
    tags: !meta.sangh && p.hashtags?.length ? p.hashtags : tags,
    // Exactly what the generator wrote, for copy and share.
    fullText: p.content,
    sources: sourcesFor(meta, references),
    platform: PLATFORM_IDS[profile.target_platform] || 'x',
    language: profile.post_language || 'hi',
    voice: voiceSlug(profile),
    status: p.status === 'published' ? 'posted' : p.status,
    createdAt,
    // UTC calendar day, the same key the backend's one-post-per-story rule uses.
    day: createdAt.slice(0, 10),
    // One refinement per post; while it's fresh, both versions can be switched.
    refined: Boolean(p.refined_at),
    hasOtherVersion: Boolean(p.previous_content),
    // Sir's topic flow: the narrative frame this post was written from
    // ({index, of, text}), and the hashtags the editor offers. Such a post is
    // not refined; the next one takes the next frame.
    topicFrame: meta.narrative_frame || null,
    tagSuggestions: meta.post_parts?.suggested_hashtags || [],
    // The image card's extra words (kicker, supporting line, chips, the
    // phrase to colour), when the post's generation gave them.
    imageCard: meta.post_parts?.card || null,
    // A BJP post's two pages (sir's Prompt 2): the hook under the couplet, then {title, pointers, conclusion}.
    pages: meta.post_parts?.pages ? { hook: meta.post_parts.hook || '', ...meta.post_parts.pages } : null,
    sangh: Boolean(meta.sangh),
    // 'oppose' on a post about the opposition (sir's topic flow).
    stance: meta.stance || '',
  }
}

const PARTY_NAME = 'Bharatiya Janata Party'

/**
 * Backend QuestionResponse -> {id, text: {en, hi}, options: [{value, en, hi}],
 * def, required, order}. Answers are stored as the English option text, so
 * `value` is always the English option; `hi` is only for display.
 */
function toQuestion(q) {
  const hi = q.options_hi || []
  return {
    id: q.question_id,
    text: { en: q.question_text, hi: q.question_text_hi || q.question_text },
    options: (q.options || []).map((o, i) => ({ value: o, en: o, hi: hi[i] || o })),
    def: q.default_option || q.options?.[0] || '',
    required: Boolean(q.is_compulsory),
    order: q.display_order ?? 0,
  }
}

const byOrder = (a, b) => a.order - b.order

/** Today's UTC day key, matching the backend's created_day. */
export const todayKey = () => new Date().toISOString().slice(0, 10)

// ─── Real backend ───────────────────────────────────────────────────────

// Feed rows by kind ('news', 'sangh'), shared by every language and kept a
// while: a language switch or a return to the feed re-reads nothing.
const rowsCache = new Map()
function cachedRows(kind, ttl, load) {
  const hit = rowsCache.get(kind)
  if (hit && Date.now() - hit.at < ttl) return hit.promise
  const promise = load()
  rowsCache.set(kind, { at: Date.now(), promise })
  promise.catch(() => rowsCache.delete(kind))
  return promise
}

const SANGH_CACHE_KEY = 'rssgpt.sangh_brief.v1'
const SANGH_CACHE_TTL = 15 * 60_000
const SANGH_REVALIDATE_MS = 2 * 60_000
let sanghArchiveLoad = null
const sanghUpdateListeners = new Set()

function readSanghStorage() {
  try {
    const raw = localStorage.getItem(SANGH_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.rows) || !parsed.rows.length) return null
    if (Date.now() - (parsed.at || 0) > SANGH_CACHE_TTL) return null
    return parsed
  } catch {
    return null
  }
}

function writeSanghStorage(rows) {
  try {
    localStorage.setItem(SANGH_CACHE_KEY, JSON.stringify({ at: Date.now(), rows }))
  } catch {
    // Storage full or blocked: in-memory cache still holds it.
  }
}

const real = {
  getStory: async (id, lang = 'hi') => toStoryDetail(await request(`/news/${id}`), lang),
  async sendOtp({ channel, value, purpose }) {
    const r = await request('/auth/otp/send', {
      method: 'POST',
      auth: false,
      body: { channel: CHANNELS[channel], target: value, purpose: PURPOSES[purpose] || purpose },
    })
    return { sent: true, delivery: r.delivery, resendAfter: r.resend_after, devOtp: r.dev_otp }
  },
  async verifyOtp({ channel, value, code, purpose = 'signup' }) {
    const r = await request('/auth/otp/verify', {
      method: 'POST',
      auth: false,
      body: { channel: CHANNELS[channel], target: value, otp_code: code, purpose: PURPOSES[purpose] || purpose },
    })
    return { tokens: r.tokens, user: toUser(r.user) }
  },
  async passwordLogin({ identifier, password }) {
    const r = await request('/auth/login', { method: 'POST', auth: false, body: { identifier, password } })
    return { tokens: r.tokens, user: toUser(r.user) }
  },
  async guestLogin({ deviceId, audience = 'neta' }) {
    const r = await request('/auth/guest', { method: 'POST', auth: false, body: { device_id: deviceId, audience } })
    return { tokens: r.tokens, user: toUser(r.user) }
  },
  async googleLogin({ credential }) {
    const r = await request('/auth/google', { method: 'POST', auth: false, body: { credential } })
    return { tokens: r.tokens, user: toUser(r.user) }
  },
  me: async () => toUser(await request('/auth/me')),
  updateProfile: async (patch) => toUser(await request('/auth/me', { method: 'PATCH', body: toProfilePatch(patch) })),
  async getQuota() {
    const q = await request('/posts/daily-quota')
    return { remaining: q.daily_remaining, limit: q.daily_limit, unlimited: Boolean(q.unlimited) }
  },
  getStories(query = {}) {
    // The rows are the same in both languages (only how they are shown
    // differs): fetched once a minute and shared, so switching the language
    // re-reads nothing. The loader prefetches them before /write opens.
    return real._getStories(query)
  },
  async _getStories({ category, issue, lang = 'hi' } = {}) {
    // The backend returns the last three days only (RSSGPT_NEWS_DAYS).
    const toStories = (rows) => {
      const list = rows
        .map((n) => ({ n, s: toStory(n, lang) }))
        .filter(({ s }) => !category || category === 'all' || s.category === category)
        .filter(({ n }) => !issue || matchesIssue(n, issue))
        .map(({ s }) => s)
      // Each story once: the SP's national narratives are no longer copied under Madhya Pradesh
      // (the same stories showed under National and State).
      return list
    }
    const rows = await cachedRows('news', 60_000, () => request('/news/', { query: { limit: 1000, include_summary: true } }))
    return toStories(rows)
  },
  // One image event for the team's activity log; never throws, never waits.
  trackImage(body) {
    return request('/track/image', { method: 'POST', body, retry: false }).catch(() => {})
  },
  async getSanghCount() {
    const result = await request('/news/sangh/brief/count')
    return Number(result.count) || 0
  },
  async getSanghStories({ lang = 'hi', onUpdate } = {}) {
    // All of RSS-GPT's own Sangh store, archive included (GET /news/sangh/brief).
    // Stale-while-revalidate in localStorage so log-in, reload and audience
    // switch render instantaneously from cache while refreshing silently.
    const toSanghStories = (rows) => rows.map((n) => ({ ...toStory(n, lang), category: 'sangh', featured: Boolean(n.featured) }))
    const loadFresh = (limit = 6000, persist = true) =>
      request('/news/sangh/brief', { query: { limit } }).then((rows) => {
        if (persist) writeSanghStorage(rows)
        return rows
      })
    const cached = readSanghStorage()
    let rows
    if (cached) {
      rows = cached.rows
      if (Date.now() - cached.at > SANGH_REVALIDATE_MS) {
        cachedRows('sangh-refresh', SANGH_REVALIDATE_MS, () => loadFresh()).catch(() => {})
      }
      return toSanghStories(rows)
    } else {
      // First paint: every story, but only what the cards and their order need
      // (headline, date, pinned). That is the whole final order from one small
      // request, so nothing is re-shuffled or reordered when the rest arrives.
      // The summary and tags (the search and the topic filter) follow at once, in
      // one more request, and fill in without moving a card.
      const warm = rowsCache.get('sangh')
      if (warm && Date.now() - warm.at < 5 * 60_000) {
        rows = await warm.promise
      } else {
        rows = await cachedRows('sangh-lite', 5 * 60_000, () => request('/news/sangh/brief', { query: { limit: 6000, lite: true } }))
        if (!sanghArchiveLoad) {
          sanghArchiveLoad = loadFresh(6000, true)
            .then((allRows) => {
              rowsCache.set('sangh', { at: Date.now(), promise: Promise.resolve(allRows) })
              for (const update of sanghUpdateListeners) update(allRows)
              return allRows
            })
            .catch(() => null)
            .finally(() => { sanghArchiveLoad = null })
        }
      }
      if (onUpdate && sanghArchiveLoad) {
        const update = (allRows) => onUpdate(toSanghStories(allRows))
        sanghUpdateListeners.add(update)
        sanghArchiveLoad.finally(() => sanghUpdateListeners.delete(update))
      }
    }
    return toSanghStories(rows)
  },
  async generatePost({ storyId, platform, tone, voice, language, profileOverrides }) {
    const r = await request('/posts/generate', {
      method: 'POST',
      body: { news_id: storyId, platform, tone, voice, language, profile_overrides: profileOverrides || undefined },
    })
    return { ...toPost(r.post, r.references), voice: voice || '' }
  },
  async refinePost({ postId, instruction, language, profileOverrides }) {
    const r = await request(`/posts/${postId}/regenerate`, {
      method: 'POST',
      body: { refinement_note: instruction, language, profile_overrides: profileOverrides || undefined },
    })
    return toPost(r.post, r.references)
  },
  // After a refine, switch which of the two versions is live.
  toggleVersion: async (postId) => toPost(await request(`/posts/${postId}/toggle-version`, { method: 'POST' })),
  translatePost: async (postId, language) => {
    const res = await request(`/posts/${postId}/translate`, { method: 'POST', body: { target_language: language } })
    const { headline, body, tags } = splitContent(res.translated_content)
    return { headline, text: body, tags, fullText: res.translated_content, language }
  },
  async listPosts({ status, q } = {}) {
    const backendStatus = status === 'posted' ? 'published' : status === 'draft' ? 'draft' : undefined
    const rows = await request('/posts/', { query: { status: backendStatus, limit: 200 } })
    const posts = rows.filter((p) => p.status !== 'archived').map((p) => toPost(p))
    if (!q) return posts
    const needle = q.toLowerCase()
    return posts.filter((p) => p.fullText.toLowerCase().includes(needle))
  },
  getPost: async (id) => toPost(await request(`/posts/${id}`)),
  cardText: async (id) => (await request(`/posts/${id}/card-text`, { method: 'POST' }))?.text || '',
  async updatePost(id, patch) {
    const body = { ...patch }
    if (body.status === 'posted') body.status = 'published'
    return toPost(await request(`/posts/${id}`, { method: 'PATCH', body }))
  },
  deletePost: (id) => request(`/posts/${id}`, { method: 'DELETE' }),
  getPartyQuestions: async () =>
    (await request('/questions/party', { query: { party: PARTY_NAME } })).map(toQuestion).sort(byOrder),
  getPositionQuestions: async (group) =>
    group ? (await request('/questions/position', { query: { party: PARTY_NAME, group } })).map(toQuestion).sort(byOrder) : [],
  async getMyAnswers(userId) {
    const rows = await request('/profile/answers', { query: { user_id: userId, limit: 500 } })
    return Object.fromEntries(rows.map((r) => [r.question_id, r.answer]))
  },
  // Contact, Join, Donate and the role-change request: emailed to the team.
  sendContact: async (body) => {
    const r = await request('/contact', { method: 'POST', body })
    // A contact or join form is a lead; a donation form, a donation intent. A role change is neither.
    if (body?.kind === 'donate') track('donate_intent')
    else if (body?.kind === 'contact' || body?.kind === 'join') track('lead', { form: body.kind })
    return r
  },
  // Analytics (src/analytics, backend services/analytics_service.py).
  analyticsMe: () => request('/analytics/me'),
  analyticsPrivacy: (optOut) => request('/analytics/me/privacy', { method: 'PUT', body: { opt_out: optOut } }),
  analyticsSummary: (days, group) => request('/analytics/summary', { query: { days, group } }),
  analyticsConfig: () => request('/analytics/config'),
  analyticsSaveConfig: (patch) => request('/analytics/config', { method: 'PUT', body: patch }),
  analyticsVerifyMeta: () => request('/analytics/meta/verify', { method: 'POST' }),
  analyticsTestMeta: () => request('/analytics/meta/test', { method: 'POST' }),
  analyticsAccess: () => request('/analytics/access'),
  analyticsGrant: (identifier, role) => request('/analytics/access', { method: 'POST', body: { identifier, role } }),
  analyticsRevoke: (userId) => request(`/analytics/access/${userId}`, { method: 'DELETE' }),
  analyticsAudit: () => request('/analytics/audit'),
  saveAnswers: (userId, answers) =>
    request('/profile/answers', { method: 'PUT', body: { user_id: userId, answers, source: 'profile_update' } }),
  // Loads the retrieval stack ahead of a generate (see backend posts.warm).
  warm: () => request('/posts/warm').catch(() => null),
  // Starts a cold Lambda while the visitor is still typing (no auth needed).
  wake: () => request('/health/live').catch(() => null),
  async logout() {
    const refresh_token = getRefreshToken()
    if (refresh_token) await request('/auth/logout', { method: 'POST', auth: false, body: { refresh_token } }).catch(() => {})
  },
}

// The mock's posts lack the fields toPost derives; fill them so pages see one shape.
const withDerived = (p) =>
  p && {
    headline: '',
    fullText: p.tags?.length ? `${p.text}\n\n${p.tags.join(' ')}` : p.text,
    day: p.createdAt?.slice(0, 10),
    refined: false,
    hasOtherVersion: false,
    ...p,
  }

const mockImpl = {
  ...mock,
  generatePost: async (b) => withDerived(await mock.generatePost(b)),
  refinePost: async (b) => ({ ...withDerived(await mock.refinePost(b)), refined: true }),
  listPosts: async (q) => (await mock.listPosts(q)).map(withDerived),
  updatePost: async (id, patch) => withDerived(await mock.updatePost(id, patch)),
  getPost: async (id) => (await mock.listPosts({})).map(withDerived).find((p) => p.id === id) || null,
  cardText: async () => '',
  toggleVersion: async () => {
    throw new Error('not supported in mock')
  },
  translatePost: async (postId, language) => {
    const text = language === 'en' ? '[Sample translation] The nation comes first.' : '[नमूना अनुवाद] राष्ट्र सर्वोपरि।'
    return { headline: '', text, tags: [], fullText: text, language }
  },
  warm: async () => null,
  wake: async () => null,
  sendContact: async () => ({ message: 'ok' }),
  logout: async () => {},
}

const impl = USE_MOCK ? mockImpl : real

// ─── Public API ─────────────────────────────────────────────────────────

/** @param {{channel: 'phone'|'email', value: string, purpose: 'login'|'signup'}} body
 *  @returns {Promise<{sent: boolean, delivery: 'sms'|'call'|'email', resendAfter: number}>} */
export const sendOtp = (body) => impl.sendOtp(body)

/** Verifies the code and stores the session.
 *  @param {{channel, value, code, purpose: 'login'|'signup'}} body
 *  @returns {Promise<{user: object}>} */
export async function verifyOtp(body) {
  const res = await impl.verifyOtp(body)
  startSession(res)
  return res
}

/** Email or mobile and a password: only for accounts given a password by hand. */
export async function passwordLogin(body) {
  const res = await impl.passwordLogin(body)
  startSession(res)
  return res
}

/** A log-in or sign-up: keep the session, and shuffle the Sangh feed anew. */
function startSession(res) {
  setToken(res.tokens || res.token)
  newFeedSeed()
}

const DEVICE_KEY = 'rssgpt.device'
/** A random id this browser keeps, so it gets the same guest account back. */
function deviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '')
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return `tmp${Date.now()}${Math.random().toString(36).slice(2, 10)}`
  }
}

/** Continue as a guest, BJP ('neta') or swayamsevak ('sangh'): this browser's ready-made account for that side. */
export async function guestLogin(audience = 'neta') {
  const res = await impl.guestLogin({ deviceId: deviceId(), audience })
  startSession(res)
  return res
}

/** The writer opened, saved or shared the image card ({ action: 'open'|'download'|'share', postId, look, template, party, size, platform, images }); `images` are small JPEG previews (base64) of what was saved or shared, for the team's monitor. */
export function trackImage({ action, postId = '', look = '', template = '', party = '', size = '', platform = '', images = [] }) {
  try {
    impl.trackImage?.({ action, post_id: String(postId || ''), look, template, party, size, platform, images })
  } catch { /* a lost event is not worth an error */ }
  // The site's own analytics: how the image card is used (no post id, no text).
  if (action === 'open') track('image_open', { template })
  else if (action === 'download') track('image_download', { template, size })
  else if (action === 'share') track('image_share', { platform })
}

// ─── Analytics (dashboard, Meta settings, access, privacy) ──────────────
export const analyticsMe = () => real.analyticsMe()
export const analyticsPrivacy = (optOut) => real.analyticsPrivacy(optOut)
export const analyticsSummary = (days, group) => real.analyticsSummary(days, group)
export const analyticsConfig = () => real.analyticsConfig()
export const analyticsSaveConfig = (patch) => real.analyticsSaveConfig(patch)
export const analyticsVerifyMeta = () => real.analyticsVerifyMeta()
export const analyticsTestMeta = () => real.analyticsTestMeta()
export const analyticsAccess = () => real.analyticsAccess()
export const analyticsGrant = (identifier, role) => real.analyticsGrant(identifier, role)
export const analyticsRevoke = (userId) => real.analyticsRevoke(userId)
export const analyticsAudit = () => real.analyticsAudit()

/** Stories from the Sarsanghchalak's speeches, last three days, newest first. */
export const getSanghStories = (query) => (impl.getSanghStories ? impl.getSanghStories(query) : Promise.resolve([]))

/** @param {{credential: string}} body Google ID token from Google Identity Services. */
export async function googleLogin(body) {
  const res = await impl.googleLogin(body)
  startSession(res)
  return res
}

export const me = () => impl.me()

/** Ends the session on the server (best effort) and forgets the tokens. */
export function logout() {
  impl.logout().catch(() => {})
  setToken(null)
}

/** Profile fields: name, party, level, role, morchaPost, state, city, area, dob (YYYY-MM-DD), uiLang. */
export const updateProfile = (patch) => impl.updateProfile(patch)

/** @returns {Promise<{remaining: number, limit: number}>} posts that can still be published today. */
export const getQuota = () => impl.getQuota()

/** @param {{category?: 'all'|'own'|'opposition'|'general', issue?: string, lang?: string}} query
 *  @returns {Promise<Array<{id, headline, source, time, category, tenant, sourceUrl}>>} */
export const getStories = (query) => impl.getStories(query)
/** Topics page (local trial): [{side, name, ids, count, heat, regions}], hottest first. */
export const getTopics = () => (USE_MOCK ? Promise.resolve([]) : request('/news/topics'))
export const getSanghCount = () => impl.getSanghCount ? impl.getSanghCount() : Promise.resolve(null)
/**
 * Starts loading the feed behind a sign-in curtain, waiting at most `ms` for
 * it: a cold server can take seconds, and the curtain must not hold the writer
 * that long. The load goes on; /write shows its own loading if it is not done.
 */
export function warmStories(query = {}, ms = 2500) {
  const { audience, ...rest } = query
  const fn = audience === 'sangh' && impl.getSanghStories ? impl.getSanghStories : impl.getStories
  const load = fn(rest).catch(() => null)
  return Promise.race([load, new Promise((r) => setTimeout(r, ms))])
}
/** @returns {Promise<{id, headline, description, summary, source, sourceUrl, contentType, date, tenant, category}>} */
export const getStory = (id, lang) => impl.getStory(id, lang)

/** @param {{storyId, platform, tone, voice, language}} body
 *  @returns {Promise<{id, storyId, headline, text, tags: string[], fullText, sources: {label, url}[], platform,
 *    language, voice, status: 'draft'|'posted', createdAt, day, refined, hasOtherVersion}>} */
export const generatePost = (body) => impl.generatePost(body)
export const refinePost = (body) => impl.refinePost(body)
export const toggleVersion = (postId) => impl.toggleVersion(postId)
/** @returns {Promise<{headline, text, tags, fullText, language}>} the post in the other language. */
export const translatePost = (postId, language) => impl.translatePost(postId, language)

/** @param {{status?: 'all'|'draft'|'posted', q?: string}} query */
export const listPosts = (query) => impl.listPosts(query)
export const updatePost = (id, patch) => impl.updatePost(id, patch)
export const getPost = (id) => impl.getPost(id)
export const cardText = (id) => impl.cardText(id)
export const deletePost = (id) => impl.deletePost(id)
export const warm = () => impl.warm()
export const wake = () => impl.wake()

/** The ten questions on how the user speaks for the party. @returns {Promise<Question[]>} */
export const getPartyQuestions = () => impl.getPartyQuestions()
/** The five questions for a role group ('Mandal', 'Elected office', …; see data/partyRoles groupForRole). */
export const getPositionQuestions = (group) => impl.getPositionQuestions(group)
/** Saved answers as {question_id: englishOption}. */
export const getMyAnswers = (userId) => impl.getMyAnswers(userId)
/** Saves a batch of answers {question_id: englishOption}. */
export const saveAnswers = (userId, answers) => impl.saveAnswers(userId, answers)

/** @param {{kind: 'contact'|'join'|'donate'|'role_change', name: string, email?: string, phone?: string,
 *  state?: string, city?: string, help?: string, amount?: string, message?: string, website?: string}} body */
export const sendContact = (body) => impl.sendContact(body)
