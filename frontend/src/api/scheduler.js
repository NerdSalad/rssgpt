// The Scheduler's API (backend/api/v1/scheduler.py): plans, the writer's schedule, paying, pausing,
// a sample, and what was sent. With VITE_API_MOCK on, an in-browser stand-in keeps one schedule.
import { request, USE_MOCK } from './client'
import { track } from '../analytics/tracker.js'

// The same table as backend/services/scheduler_plans.py: the page can draw before /plans answers.
export const PLAN_IDS = ['ek', 'do', 'sampoorn']
export const PLAN_RULES = {
  ek: { choices: 1, channelsMax: 1, timesMax: 1, slide: false, caption: false, stories: 1 },
  do: { choices: 2, channelsMax: 1, timesMax: 1, slide: false, caption: false, stories: 2 },
  sampoorn: { choices: 0, channelsMax: 2, timesMax: 2, slide: true, caption: true, stories: null },
}
// Billed every week, month or year. A year is ten months (two free); a week is about 30% of a month.
export const PERIODS = ['week', 'month', 'year']
const fmt = (sym, minor) => {
  const v = minor / 100
  return `${sym}${v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
}
const P = (amount, period, sym, currency) => {
  let aMonth = null
  if (period === 'year') aMonth = currency === 'INR' ? Math.floor(amount / 12 / 100) * 100 : Math.floor(amount / 12)
  return { currency, amount, period, regular: null, label: fmt(sym, amount), regular_label: null, monthly_label: aMonth === null ? null : fmt(sym, aMonth) }
}
const plan = (sym, cur, [w, m, y]) => ({ week: P(w, 'week', sym, cur), month: P(m, 'month', sym, cur), year: P(y, 'year', sym, cur) })
const row = (sym, cur, ek, d, s) => ({ ek: plan(sym, cur, ek), do: plan(sym, cur, d), sampoorn: plan(sym, cur, s) })
// [week, month, year] in the currency's smallest unit; the same table as the backend's.
export const PRICES = {
  in: row('₹', 'INR', [4900, 14900, 149000], [8900, 29900, 299000], [17900, 59900, 599000]),
  us: row('$', 'USD', [199, 699, 6999], [349, 1199, 11999], [599, 1999, 19999]),
  uk: row('£', 'GBP', [199, 599, 5999], [299, 999, 9999], [499, 1699, 16999]),
  au: row('A$', 'AUD', [349, 1099, 10999], [549, 1799, 17999], [899, 2999, 29999]),
  ca: row('C$', 'CAD', [299, 899, 8999], [449, 1499, 14999], [749, 2499, 24999]),
  eu: row('€', 'EUR', [199, 649, 6499], [349, 1099, 10999], [549, 1799, 17999]),
  ae: row('AED ', 'AED', [749, 2499, 24999], [1199, 3999, 39999], [2099, 6999, 69999]),
  sg: row('S$', 'SGD', [299, 899, 8999], [449, 1499, 14999], [749, 2499, 24999]),
  world: row('$', 'USD', [149, 399, 3999], [199, 699, 6999], [399, 1299, 12999]),
}
/** A price for a region, plan and period (unknown ones fall back to India and monthly). */
export const priceOf = (region, planId, period = 'month') => (PRICES[region] || PRICES.in)[planId][PERIODS.includes(period) ? period : 'month']
export const REGIONS = Object.keys(PRICES)
export const TIMES = Array.from({ length: 33 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)

const EURO_CITIES = /^Europe\/(Amsterdam|Athens|Berlin|Bratislava|Brussels|Dublin|Helsinki|Lisbon|Ljubljana|Luxembourg|Madrid|Malta|Monaco|Paris|Riga|Rome|Tallinn|Vienna|Vilnius|Zagreb|Nicosia)$/
const CANADA_CITIES = /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Moncton|Whitehorse|Yellowknife)$/
const US_CITIES = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Adak|Nome|Sitka|Menominee|(Indiana|Kentucky|North_Dakota)\/.+)|Pacific\/Honolulu)$/

/**
 * The writer's region from the browser's time zone. Only the euro countries count as Europe and only
 * US / Canadian zones as North America; Mexico, Brazil, Switzerland, Poland ... are the rest of the world.
 */
export function regionOfTimeZone(tz = '') {
  if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'in'
  if (['Europe/London', 'Europe/Belfast', 'Europe/Jersey', 'Europe/Guernsey', 'Europe/Isle_of_Man'].includes(tz)) return 'uk'
  if (tz.startsWith('Australia/')) return 'au'
  if (CANADA_CITIES.test(tz)) return 'ca'
  if (US_CITIES.test(tz)) return 'us'
  if (EURO_CITIES.test(tz) || tz === 'Asia/Nicosia') return 'eu'
  if (tz === 'Asia/Dubai') return 'ae'
  if (tz === 'Asia/Singapore') return 'sg'
  return tz ? 'world' : 'in'
}

export function guessRegion() {
  let tz = ''
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '' } catch { /* unknown */ }
  return regionOfTimeZone(tz)
}

/** A new form for a plan, from the profile (state, phone, email). */
export function blankForm(plan, user, region = 'in', period = 'month') {
  const state = user?.state || ''
  const choice = (source, level) => ({ source, opposition: 'all', level: level === 'state' && state ? 'state' : 'national', state: level === 'state' && state ? state : null, issue: null })
  return {
    plan, region, period: PERIODS.includes(period) ? period : 'month',
    channels: ['whatsapp'],
    whatsapp: user?.phone || '', email: user?.email || '', wa_opt_in: false,
    choices: plan === 'ek' ? [choice('party', 'national')] : plan === 'do' ? [choice('party', 'national'), choice('opposition', 'state')] : [],
    filters: plan === 'sampoorn' ? { parties: ['bjp', 'congress', 'samajwadi'], levels: ['national', 'state'], states: [], issues: [] } : null,
    extras: plan === 'sampoorn' ? { slide: true, caption: true, hashtags: true } : { slide: false, caption: false, hashtags: false },
    caption_lang: 'hi',
    times: plan === 'sampoorn' ? ['08:00', '19:00'] : ['08:00'],
    card: { look: 'dark', layout: 'classic', name: '', role: '' },
  }
}

/** The form moved to another plan: what it can keep, kept. */
export function reshapeForm(form, plan, user) {
  const next = blankForm(plan, user, form.region, form.period)
  const rules = PLAN_RULES[plan]
  next.whatsapp = form.whatsapp
  next.email = form.email
  next.wa_opt_in = form.wa_opt_in
  next.card = form.card
  next.caption_lang = form.caption_lang
  next.channels = rules.channelsMax === 2 ? [...new Set([...form.channels, 'whatsapp', 'email'])] : [form.channels[0] || 'whatsapp']
  next.times = form.times.slice(0, rules.timesMax)
  if (rules.timesMax === 2 && next.times.length < 2) next.times = [...new Set([...next.times, '19:00'])].sort()
  if (rules.choices) {
    const kept = form.choices.slice(0, rules.choices)
    next.choices = [...kept, ...next.choices.slice(kept.length)].slice(0, rules.choices)
  }
  return next
}

// ── the real API ───────────────────────────────────────────────────────────
const real = {
  plans: () => request('/scheduler/plans'),
  me: async () => (await request('/scheduler/me')).schedule,
  save: async (form) => (await request('/scheduler/me', { method: 'PUT', body: form })).schedule,
  savePhoto: (dataUrl) => request('/scheduler/me/photo', { method: 'PUT', body: { data_url: dataUrl } }),
  photo: async () => (await request('/scheduler/me/photo')).data_url,
  deletePhoto: () => request('/scheduler/me/photo', { method: 'DELETE' }),
  checkout: () => request('/scheduler/me/checkout', { method: 'POST' }),
  confirm: async (body) => (await request('/scheduler/me/confirm', { method: 'POST', body })).schedule,
  pause: async (days) => (await request('/scheduler/me/pause', { method: 'POST', body: { days: days || null } })).schedule,
  resume: async () => (await request('/scheduler/me/resume', { method: 'POST' })).schedule,
  cancel: async () => (await request('/scheduler/me/cancel', { method: 'POST' })).schedule,
  changePlan: async (form) => (await request('/scheduler/me/plan', { method: 'PUT', body: form })).schedule,
  test: async () => (await request('/scheduler/me/test', { method: 'POST' })).schedule,
  deliveries: async () => (await request('/scheduler/me/deliveries')).deliveries,
}

// ── the stand-in ───────────────────────────────────────────────────────────
const KEY = 'rssgpt.mock.schedule'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null } }
const keep = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* best effort */ } return s }
function nextAt(s) {
  if (!s || !['active', 'past_due'].includes(s.status)) return null
  const now = new Date()
  for (let d = 0; d < 3; d++) {
    for (const t of s.times) {
      const [h, m] = t.split(':').map(Number)
      const at = new Date(now)
      at.setDate(now.getDate() + d)
      at.setHours(h, m, 0, 0)
      if (at > now) return at.toISOString()
    }
  }
  return null
}
const view = (s) => s && { ...s, price: priceOf(s.region || 'in', s.plan, s.period), next_delivery_at: nextAt(s) }
const mock = {
  plans: async () => ({ regions: PRICES, periods: PERIODS, times: TIMES }),
  me: async () => { await wait(250); return view(load()) },
  save: async (form) => { await wait(300); const s = load(); return view(keep({ ...(s || { status: 'draft' }), ...form })) },
  savePhoto: async (d) => { try { localStorage.setItem(KEY + '.photo', d) } catch { /* best effort */ } return null },
  photo: async () => { try { return localStorage.getItem(KEY + '.photo') } catch { return null } },
  deletePhoto: async () => null,
  checkout: async () => { await wait(500); const s = load(); const p = priceOf(s.region, s.plan, s.period); return { provider: 'dev', amount: p.amount, currency: p.currency } },
  confirm: async () => { const s = load(); return view(keep({ ...s, status: 'active', current_period_end: new Date(Date.now() + ({ week: 7, month: 30, year: 365 }[s.period] || 30) * 864e5).toISOString() })) },
  pause: async (days) => { const s = load(); return view(keep({ ...s, status: 'paused', paused_until: days ? new Date(Date.now() + days * 864e5).toISOString() : null })) },
  resume: async () => { const s = load(); return view(keep({ ...s, status: 'active', paused_until: null })) },
  cancel: async () => { const s = load(); return view(keep({ ...s, cancel_at_period_end: true })) },
  changePlan: async (form) => { const s = load(); return view(keep({ ...s, ...form })) },
  test: async () => { const s = load(); return view(keep({ ...s, test_requested_at: new Date().toISOString() })) },
  deliveries: async () => [],
}

const impl = USE_MOCK ? mock : real

export const plans = () => impl.plans()
export const getSchedule = () => impl.me()
export const saveSchedule = (form) => impl.save(form)
export const saveSchedulePhoto = (dataUrl) => impl.savePhoto(dataUrl)
export const getSchedulePhoto = () => impl.photo()
export const deleteSchedulePhoto = () => impl.deletePhoto()
export async function startCheckout() {
  const r = await impl.checkout()
  track('scheduler_checkout', { provider: r.provider })
  return r
}
export async function confirmPayment(body) {
  const s = await impl.confirm(body)
  track('scheduler_paid', { plan: s?.plan })
  return s
}
export const pauseSchedule = (days) => impl.pause(days)
export const resumeSchedule = () => impl.resume()
export const cancelSchedule = () => impl.cancel()
export const changePlan = (form) => impl.changePlan(form)
export const sendSample = () => impl.test()
export const getDeliveries = () => impl.deliveries()

/** Razorpay's checkout script, loaded once when a payment starts. */
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve(window.Razorpay)
    s.onerror = () => reject(new Error('Razorpay did not load'))
    document.head.appendChild(s)
  })
}
