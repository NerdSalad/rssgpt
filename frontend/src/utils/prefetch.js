// Loads a page's code before it is asked for, so the click that follows has
// nothing to wait for. The imports are the same modules App.jsx lazy-loads, so
// the browser fetches each chunk once. A failed fetch is ignored: the click
// then loads the page the ordinary way.
const PAGES = {
  '/start': () => import('../pages/Start.jsx'),
  '/login': () => import('../pages/Login.jsx'),
  '/signup': () => import('../pages/Signup.jsx'),
  '/write': () => Promise.all([import('../layouts/AppLayout.jsx'), import('../pages/Write.jsx')]),
  '/topics': () => Promise.all([import('../layouts/AppLayout.jsx'), import('../pages/Topics.jsx')]),
  // The app's other tabs: loaded once the app is open, so the first click on each is instant too.
  '/posts': () => import('../pages/Posts.jsx'),
  '/settings': () => import('../pages/Settings.jsx'),
  '/schedule': () => import('../pages/Schedule.jsx'),
  '/analytics': () => import('../pages/Analytics.jsx'),
}

const done = new Set()

/** A page's code, to wait on. Resolves at once when it is already loaded. */
export const loadRoute = async (to) => PAGES[to.split(/[?#]/)[0]]?.()

export function prefetchRoute(to) {
  const path = String(to || '').split(/[?#]/)[0]
  const load = PAGES[path]
  if (!load || done.has(path)) return
  done.add(path)
  try {
    Promise.resolve(load()).catch(() => done.delete(path))
  } catch {
    done.delete(path)
  }
}

/** Prefetch these once the browser is idle (never competes with first paint). */
export function prefetchWhenIdle(paths) {
  const run = () => paths.forEach(prefetchRoute)
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 2000)
}
