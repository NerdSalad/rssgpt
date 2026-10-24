// Thin fetch wrapper for the FastAPI backend.
//
// Until the backend is wired in, VITE_API_MOCK (default "true") routes every
// call in src/api/* to src/api/mock.js instead. Set VITE_API_MOCK=false to use
// the real server (proxied at /api in dev, see vite.config.js).

export const USE_MOCK = import.meta.env.VITE_API_MOCK !== 'false'
const BASE = import.meta.env.VITE_API_BASE || '/api'
const TOKEN_KEY = 'rssgpt.token'

export class ApiError extends Error {
  constructor(message, { status = 0, code, data } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.data = data
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Storage blocked: the session lasts until the tab closes.
  }
}

export async function request(path, { method = 'GET', body, query, signal } = {}) {
  const url = new URL(BASE + path, window.location.origin)
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
    }
  }
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError('network', { code: 'network' })
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    const message = (data && (data.detail || data.message)) || res.statusText
    throw new ApiError(typeof message === 'string' ? message : 'error', {
      status: res.status,
      code: data?.code,
      data,
    })
  }
  return data
}
