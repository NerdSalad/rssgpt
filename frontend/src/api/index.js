// Every backend call the UI makes. Pages import from here only.
//
// TODO(backend): the real endpoint paths below are guesses modelled on
// AmbedkarGPT; align them with the FastAPI routes when the backend lands.

import { request, setToken, USE_MOCK } from './client'
import * as mock from './mock'

export { ApiError, getToken } from './client'
export { USE_MOCK }

const real = {
  sendOtp: (body) => request('/auth/otp/send', { method: 'POST', body }),
  verifyOtp: (body) => request('/auth/otp/verify', { method: 'POST', body }),
  googleLogin: (body) => request('/auth/google', { method: 'POST', body }),
  me: () => request('/auth/me'),
  updateProfile: (body) => request('/users/me', { method: 'PATCH', body }),
  getQuota: () => request('/quota'),
  getStories: (query) => request('/news', { query }),
  generatePost: (body) => request('/generate', { method: 'POST', body }),
  refinePost: ({ postId, instruction }) => request(`/posts/${postId}/refine`, { method: 'POST', body: { instruction } }),
  listPosts: (query) => request('/posts', { query }),
  updatePost: (id, body) => request(`/posts/${id}`, { method: 'PATCH', body }),
  deletePost: (id) => request(`/posts/${id}`, { method: 'DELETE' }),
}

const impl = USE_MOCK ? mock : real

/** @param {{channel: 'phone'|'email', value: string, purpose: 'login'|'signup'}} body
 *  @returns {Promise<{sent: boolean, delivery: 'sms'|'call'|'email', resendAfter: number}>} */
export const sendOtp = (body) => impl.sendOtp(body)

/** Verifies the code and stores the session token.
 *  @returns {Promise<{token: string, user: object}>} */
export async function verifyOtp(body) {
  const res = await impl.verifyOtp(body)
  setToken(res.token)
  return res
}

/** @param {{credential: string}} body Google ID token from Google Identity Services. */
export async function googleLogin(body) {
  const res = await impl.googleLogin(body)
  setToken(res.token)
  return res
}

export const me = () => impl.me()
export const logout = () => setToken(null)

/** Profile fields: name, party, level, role, morchaPost, state, city, area, dob (YYYY-MM-DD), uiLang. */
export const updateProfile = (patch) => impl.updateProfile(patch)

/** @returns {Promise<{remaining: number, limit: number}>} */
export const getQuota = () => impl.getQuota()

/** @param {{category?: string, issue?: string, lang?: string}} query
 *  @returns {Promise<Array<{id, headline, source, time, category, issue}>>} */
export const getStories = (query) => impl.getStories(query)

/** @param {{storyId, platform, tone, voice, language, issue?}} body
 *  @returns {Promise<{id, text, tags: string[], sources: {label, url}[], platform, language, status, createdAt}>} */
export const generatePost = (body) => impl.generatePost(body)
export const refinePost = (body) => impl.refinePost(body)

/** @param {{status?: 'all'|'draft'|'posted', q?: string}} query */
export const listPosts = (query) => impl.listPosts(query)
export const updatePost = (id, patch) => impl.updatePost(id, patch)
export const deletePost = (id) => impl.deletePost(id)
