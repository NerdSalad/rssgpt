// Thin fetch wrapper for the FastAPI backend (/api/v1, proxied in dev).
//
// VITE_API_MOCK=true routes every call in src/api/* to the in-browser mock in
// src/api/mock.js instead, for working on the UI without the backend.

import { captureApiSuccess } from '../observability/posthog.js'
import { trackApi } from '../analytics/tracker.js'

export const USE_MOCK = import.meta.env.VITE_API_MOCK === 'true'
const BASE = import.meta.env.VITE_API_BASE || '/api/v1'
const TOKEN_KEY = 'rssgpt.token'
const REFRESH_KEY = 'rssgpt.refresh'
export const SIGNED_OUT_EVENT = 'rssgpt:signed-out'

export class ApiError extends Error {
  constructor(message, { status = 0, code, data } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.data = data
  }
}

function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key, value) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch {
    // Storage blocked: the session lasts until the tab closes.
  }
}

export const getToken = () => read(TOKEN_KEY)
export const getRefreshToken = () => read(REFRESH_KEY)

/** Accepts the backend's `tokens` object, a bare access token, or null to clear. */
export function setToken(tokens) {
  if (tokens && typeof tokens === 'object') {
    write(TOKEN_KEY, tokens.access_token)
    write(REFRESH_KEY, tokens.refresh_token)
  } else {
    write(TOKEN_KEY, tokens || null)
    if (!tokens) write(REFRESH_KEY, null)
  }
}

/** FastAPI errors carry `detail` as a string, or as {code|error, message}. */
function toApiError(res, data) {
  const detail = data?.detail
  let code = data?.code
  let message = res.statusText
  if (typeof detail === 'string') message = detail
  else if (detail && typeof detail === 'object') {
    code = detail.code || detail.error || code
    message = detail.message || message
  }
  return new ApiError(message || 'error', { status: res.status, code, data })
}

async function rawFetch(url, init) {
  try {
    return await fetch(url, init)
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError('network', { code: 'network' })
  }
}

// One refresh in flight at a time, shared by every request that hit a 401.
let refreshing = null

async function refreshSession() {
  const refresh_token = getRefreshToken()
  if (!refresh_token) return false
  refreshing ??= (async () => {
    const res = await rawFetch(BASE + '/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ refresh_token }),
    })
    // Signed out or in again meanwhile: this answer is for a session that is gone.
    if (getRefreshToken() !== refresh_token) return false
    if (!res.ok) {
      setToken(null)
      // The session is over: tell the app so it can return to log in.
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT))
      return false
    }
    const data = await res.json()
    setToken(data.tokens)
    return true
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

export async function request(path, { method = 'GET', body, query, signal, auth = true, retry = true } = {}) {
  const url = new URL(BASE + path, window.location.origin)
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
    }
  }
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = auth ? getToken() : null
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await rawFetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })

  if (res.status === 401 && token && retry) {
    // A sign-in or sign-out replaced this token while the request was out:
    // never refresh (or end) the new session over it; try once as it is now.
    const current = getToken()
    if (current !== token) {
      if (current) return request(path, { method, body, query, signal, auth, retry: false })
    } else if (await refreshSession()) {
      return request(path, { method, body, query, signal, auth, retry: false })
    }
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw toApiError(res, data)
  captureApiSuccess(method, path)
  trackApi(method, path, data)
  return data
}

/**
 * A POST of raw bytes (a photo) whose answer is bytes too (an image): a Blob.
 * Signed in as for request(): one refresh on a 401, then one try more.
 */
export async function postBytes(path, blob, { signal, retry = true } = {}) {
  const token = getToken()
  const headers = { Accept: 'image/png', 'Content-Type': blob.type || 'application/octet-stream' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await rawFetch(new URL(BASE + path, window.location.origin), { method: 'POST', headers, body: blob, signal })
  if (res.status === 401 && token && retry && getToken() === token && (await refreshSession())) {
    return postBytes(path, blob, { signal, retry: false })
  }
  if (!res.ok) throw toApiError(res, await res.json().catch(() => null))
  return res.blob()
}
