// Every backend call the UI makes. Pages import from here only, and get the
// shapes documented on each function; this file maps the FastAPI responses
// (backend/schemas/*) onto them.

import { getRefreshToken, request, setToken, USE_MOCK } from './client'
import * as mock from './mock'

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
    profileComplete: Boolean(u.profile_complete),
  }
}

/** Page profile fields -> backend UpdateProfileRequest. */
function toProfilePatch(p) {
  const out = {
    full_name: p.name,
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
  return {
    id: n.id,
    headline: n.headline,
    source: (SOURCE_LABELS[n.tenant_slug] || SOURCE_LABELS.general)[lang === 'en' ? 'en' : 'hi'],
    time: when ? timeFmt.format(new Date(when.endsWith('Z') ? when : when + 'Z')) : '',
    category: storyCategory(n.tenant_slug),
    tenant: n.tenant_slug,
    sourceUrl: n.source_url || '',
  }
}

const PLATFORM_IDS = { X: 'x', Instagram: 'instagram', WhatsApp: 'whatsapp', Facebook: 'facebook' }

/** Backend PostResponse -> the post object pages read. */
function toPost(p, references) {
  const meta = p.generation_meta || {}
  const profile = meta.profile_used || {}
  const refs = references || meta.retrieval_snapshot?.chunks || []
  const seen = new Set()
  const sources = []
  for (const r of refs) {
    if (!r.video_title || seen.has(r.video_title)) continue
    seen.add(r.video_title)
    sources.push({ label: r.video_title, url: r.video_link || '' })
    if (sources.length === 2) break
  }
  return {
    id: p.id,
    storyId: p.news_id,
    text: p.content,
    tags: p.hashtags || [],
    sources,
    platform: PLATFORM_IDS[profile.target_platform] || 'x',
    language: profile.post_language || 'hi',
    voice: meta.voice || '',
    status: p.status === 'published' ? 'posted' : p.status,
    createdAt: p.created_at.endsWith('Z') ? p.created_at : p.created_at + 'Z',
  }
}

// ─── Real backend ───────────────────────────────────────────────────────

const real = {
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
  async googleLogin({ credential }) {
    const r = await request('/auth/google', { method: 'POST', auth: false, body: { credential } })
    return { tokens: r.tokens, user: toUser(r.user) }
  },
  me: async () => toUser(await request('/auth/me')),
  updateProfile: async (patch) => toUser(await request('/auth/me', { method: 'PATCH', body: toProfilePatch(patch) })),
  async getQuota() {
    const q = await request('/posts/daily-quota')
    return { remaining: q.daily_remaining, limit: q.daily_limit }
  },
  async getStories({ category, issue, lang = 'hi' } = {}) {
    const rows = await request('/news/', { query: { limit: 60, include_summary: false } })
    return rows
      .map((n) => ({ n, s: toStory(n, lang) }))
      .filter(({ s }) => !category || category === 'all' || s.category === category)
      .filter(({ n }) => !issue || matchesIssue(n, issue))
      .map(({ s }) => s)
  },
  async generatePost({ storyId, platform, tone, voice, language }) {
    const r = await request('/posts/generate', {
      method: 'POST',
      body: { news_id: storyId, platform, tone, voice, language },
    })
    return { ...toPost(r.post, r.references), voice: voice || '' }
  },
  async refinePost({ postId, instruction, language }) {
    const r = await request(`/posts/${postId}/regenerate`, {
      method: 'POST',
      body: { refinement_note: instruction, language },
    })
    return toPost(r.post, r.references)
  },
  async listPosts({ status, q } = {}) {
    const backendStatus = status === 'posted' ? 'published' : status === 'draft' ? 'draft' : undefined
    const rows = await request('/posts/', { query: { status: backendStatus, limit: 200 } })
    const posts = rows.filter((p) => p.status !== 'archived').map((p) => toPost(p))
    if (!q) return posts
    const needle = q.toLowerCase()
    return posts.filter((p) => p.text.toLowerCase().includes(needle))
  },
  async updatePost(id, patch) {
    const body = { ...patch }
    if (body.status === 'posted') body.status = 'published'
    return toPost(await request(`/posts/${id}`, { method: 'PATCH', body }))
  },
  deletePost: (id) => request(`/posts/${id}`, { method: 'DELETE' }),
  // Loads the retrieval stack ahead of a generate (see backend posts.warm).
  warm: () => request('/posts/warm').catch(() => null),
  async logout() {
    const refresh_token = getRefreshToken()
    if (refresh_token) await request('/auth/logout', { method: 'POST', auth: false, body: { refresh_token } }).catch(() => {})
  },
}

const impl = USE_MOCK ? { ...mock, warm: async () => null, logout: async () => {} } : real

// ─── Public API ─────────────────────────────────────────────────────────

/** @param {{channel: 'phone'|'email', value: string, purpose: 'login'|'signup'}} body
 *  @returns {Promise<{sent: boolean, delivery: 'sms'|'call'|'email', resendAfter: number}>} */
export const sendOtp = (body) => impl.sendOtp(body)

/** Verifies the code and stores the session.
 *  @param {{channel, value, code, purpose: 'login'|'signup'}} body
 *  @returns {Promise<{user: object}>} */
export async function verifyOtp(body) {
  const res = await impl.verifyOtp(body)
  setToken(res.tokens || res.token)
  return res
}

/** @param {{credential: string}} body Google ID token from Google Identity Services. */
export async function googleLogin(body) {
  const res = await impl.googleLogin(body)
  setToken(res.tokens || res.token)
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

/** @param {{storyId, platform, tone, voice, language}} body
 *  @returns {Promise<{id, text, tags: string[], sources: {label, url}[], platform, language, status, createdAt}>} */
export const generatePost = (body) => impl.generatePost(body)
export const refinePost = (body) => impl.refinePost(body)

/** @param {{status?: 'all'|'draft'|'posted', q?: string}} query */
export const listPosts = (query) => impl.listPosts(query)
export const updatePost = (id, patch) => impl.updatePost(id, patch)
export const deletePost = (id) => impl.deletePost(id)
export const warm = () => impl.warm()
