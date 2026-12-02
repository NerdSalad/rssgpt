// Analytics and the Meta Pixel: the consent banner, consent enforcement, one event id
// for the Pixel and the server, and the dashboard's role boundaries.
import { expect, test } from '@playwright/test'
import { setLang } from './helpers'

const NOW = () => new Date().toISOString()
const USER = {
  id: 'u1', username: 'ramesh', full_name: 'Ramesh Kumar', email: 'r@example.com', phone: '+919876543210',
  political_party: 'Bharatiya Janata Party', party_position: 'mandal_adhyaksh', state: 'Uttar Pradesh', city: 'Ayodhya',
  profile_complete: true, is_guest: false, is_email_verified: true, is_phone_verified: true, auth_providers: ['phone'],
}
const SUMMARY = {
  range: { days: 30, group: 'day' },
  internal: {
    page_views: 42, visitors: 17, sessions: 21, signed_in_users: 5, active_users: { day: 2, week: 4, month: 5 },
    avg_session_seconds: 125, signups: 3, leads: 1, signup_rate: 17.65, lead_rate: 5.88,
    sources: [{ source: 'instagram', sessions: 9 }, { source: 'direct', sessions: 8 }],
    events: [{ name: 'page_view', count: 42 }, { name: 'sign_up', count: 3 }], pages: [{ path: '/write', views: 20 }],
    devices: { mobile: 14, desktop: 7 }, series: [{ period: '2026-12-01', visitors: 9, sessions: 11, views: 22, signups: 2 }, { period: '2026-12-02', visitors: 8, sessions: 10, views: 20, signups: 1 }],
    last_event: { name: 'page_view', at: NOW() },
  },
  meta: { configured: true, enabled: true, last_success_at: NOW(), last_success_event: 'PageView', recent_errors: [], sent: 12, failed: 0 },
}

/** A tiny backend: the account, analytics, and an empty answer for anything else. */
function backend(page, { role = 'user', meta = { meta_enabled: false, pixel_id: '' } } = {}) {
  const seen = { events: [], configPuts: [] }
  const route = (r) => {
    const req = r.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')
    const json = (data, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })
    if (path === '/analytics/event') { seen.events.push(JSON.parse(req.postData() || '{}')); return r.fulfill({ status: 204 }) }
    if (path === '/analytics/public-config') return json(meta)
    if (path === '/auth/me') return json({ ...USER, created_at: NOW() })
    if (path === '/analytics/me') return json({ role, opt_out: false, events: [{ name: 'page_view', at: NOW(), path: '/write' }] })
    if (path === '/analytics/summary') return role === 'user' ? json({ detail: 'no' }, 403) : json(SUMMARY)
    if (path === '/analytics/config' && req.method() === 'GET') return json({ enabled: true, pixel_id: '1234567890', dataset_id: '1234567890', test_event_code: '', token_set: true, token_source: 'settings', can_store_token: true })
    if (path === '/analytics/config') { seen.configPuts.push(JSON.parse(req.postData() || '{}')); return json({ enabled: true, pixel_id: '1234567890', dataset_id: '1234567890', test_event_code: '', token_set: true, token_source: 'settings', can_store_token: true }) }
    if (path === '/analytics/access') return json([{ user_id: 'u9', role: 'viewer', name: 'Viewer One' }, { user_id: null, role: 'admin', name: 'boss@rssgpt.in', from_env: true }])
    if (path === '/analytics/audit') return json([{ at: NOW(), actor: 'Boss', action: 'meta_settings_saved', target: '', detail: { fields: ['pixel_id'] } }])
    if (path === '/news/' || path.startsWith('/posts') || path.startsWith('/questions') || path.startsWith('/profile')) return json([])
    return json({})
  }
  return Promise.all([page.route('**/api/v1/**', route), page.route('**/connect.facebook.net/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))]).then(() => seen)
}

test.describe('the consent banner', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('nothing is tracked before a choice, nor after "only what is needed"', async ({ page }) => {
    await setLang(page, 'en')
    const seen = await backend(page)
    await page.goto('/join')
    const banner = page.getByRole('dialog', { name: 'Your privacy' })
    await expect(banner).toBeVisible()
    await page.waitForTimeout(500)
    expect(seen.events).toHaveLength(0)
    await banner.getByRole('button', { name: 'Only what is needed' }).click()
    await expect(banner).toHaveCount(0)
    await page.goto('/contact')
    await page.waitForTimeout(500)
    expect(seen.events).toHaveLength(0)
    expect(await page.evaluate(() => typeof window.fbq)).toBe('undefined')
  })

  test('"allow all": the page view goes to our server, and to Meta with the same event id', async ({ page }) => {
    await setLang(page, 'en')
    const seen = await backend(page, { meta: { meta_enabled: true, pixel_id: '1234567890' } })
    await page.goto('/?utm_source=reel_12&utm_medium=social&fbclid=abc')
    await page.getByRole('dialog', { name: 'Your privacy' }).getByRole('button', { name: 'Allow all' }).click()
    await expect.poll(() => seen.events.filter((e) => e.name === 'page_view').length).toBeGreaterThan(0)
    const view = seen.events.find((e) => e.name === 'page_view')
    expect(view.consent).toEqual({ analytics: true, ads: true })
    expect(view.utm).toEqual({ utm_source: 'reel_12', utm_medium: 'social' })
    expect(view.page_url).not.toContain('?')
    expect(view.fbc).toMatch(/^fb\.1\.\d+\.abc$/)
    // The Pixel queued the same event with the same eventID (Meta counts the two as one).
    await expect.poll(() => page.evaluate(() => (window.fbq?.queue || []).filter((c) => c[0] === 'track').map((c) => [c[1], c[3]?.eventID]))).toContainEqual(['PageView', view.event_id])
    expect(await page.evaluate(() => (window.fbq.queue || []).some((c) => c[0] === 'init' && c[1] === '1234567890'))).toBe(true)
  })

  test('usage numbers only: events reach our server, Meta gets nothing', async ({ page }) => {
    await setLang(page, 'en')
    const seen = await backend(page, { meta: { meta_enabled: true, pixel_id: '1234567890' } })
    await page.goto('/')
    const banner = page.getByRole('dialog', { name: 'Your privacy' })
    await banner.getByRole('button', { name: 'Choose' }).click()
    await expect(banner.getByRole('checkbox', { name: /Usage numbers/ })).toBeChecked()
    await expect(banner.getByRole('checkbox', { name: /Meta advertising/ })).not.toBeChecked()
    await banner.getByRole('button', { name: 'Save my choice' }).click()
    await expect.poll(() => seen.events.length).toBeGreaterThan(0)
    expect(seen.events.every((e) => e.consent.ads === false && !e.fbp && !e.fbc)).toBe(true)
    expect(await page.evaluate(() => typeof window.fbq)).toBe('undefined')
  })
})

async function signIn(page) {
  await setLang(page, 'en')
  await page.addInitScript(() => localStorage.setItem('rssgpt.token', 'a1'))
}

test('a regular user sees only their own data and privacy choice', async ({ page }) => {
  await signIn(page)
  await backend(page, { role: 'user' })
  await page.goto('/analytics')
  await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Overview' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'My recent activity' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Do not keep my activity/ })).toBeVisible()
})

test('an admin sees the dashboard, internal apart from Meta, and the token is never shown', async ({ page }) => {
  await signIn(page)
  const seen = await backend(page, { role: 'admin' })
  await page.goto('/analytics')
  for (const tab of ['Overview', 'Meta', 'Access', 'Audit log', 'My data']) await expect(page.getByRole('radio', { name: tab })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Internal analytics' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Meta (sent by us)' })).toBeVisible()
  await expect(page.getByText('17', { exact: true })).toBeVisible()
  await expect(page.getByText('instagram')).toBeVisible()
  await page.getByRole('button', { name: 'Show as a table' }).click()
  await expect(page.getByRole('cell', { name: '2026-12-01' })).toBeVisible()

  await page.getByRole('radio', { name: 'Meta' }).click()
  const token = page.getByLabel('Conversions API access token')
  await expect(token).toHaveValue('')
  await expect(page.getByText(/A token is set \(saved here\)/)).toBeVisible()
  await page.getByLabel('Meta Pixel ID').fill('9876543210')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect.poll(() => seen.configPuts.length).toBe(1)
  expect(seen.configPuts[0]).toMatchObject({ pixel_id: '9876543210', access_token: null })

  await page.getByRole('radio', { name: 'Access' }).click()
  await expect(page.getByText('Viewer One')).toBeVisible()
  await expect(page.getByText(/set on the server/)).toBeVisible()
  await page.getByRole('radio', { name: 'Audit log' }).click()
  await expect(page.getByRole('cell', { name: /Meta settings saved/ })).toBeVisible()
})
