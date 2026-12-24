// Read-only pages against the real backend. No OTP is ever sent.
import { expect, test } from '@playwright/test'
import { pick, blockRealOtp, closeLangPopup, expectHitTargets, expectNoHorizontalOverflow, SHOTS, setLang, watchConsole } from './helpers'

const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
]

// The hero's two ticks ("Hindi and English", "New narratives every day") share one line on a phone.
for (const lang of ['hi', 'en']) {
  test(`landing hero ticks: two, on one line (${lang}, 360px)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await setLang(page, lang)
    await blockRealOtp(page)
    await page.goto('/')
    await closeLangPopup(page)
    const ticks = page.locator('section#top ul li')
    await expect(ticks).toHaveCount(2)
    const [a, b] = [await ticks.nth(0).boundingBox(), await ticks.nth(1).boundingBox()]
    expect(Math.abs(a.y - b.y)).toBeLessThan(4)
    expect(b.x + b.width).toBeLessThanOrEqual(360)
    await expect(page.locator('section#top')).not.toContainText(/4 platforms|4 प्लेटफ़ॉर्म/)
  })
}

// The first screen: the button is on it without scrolling, and the header stays put as a compact pill.
for (const [width, height] of [[320, 640], [390, 844], [820, 1180], [1024, 768], [1280, 720], [1440, 900]]) {
  for (const lang of ['hi', 'en']) {
    test(`landing first screen: ${lang} ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await setLang(page, lang)
      await page.goto('/')
      await closeLangPopup(page)
      await expect(page.locator('.lp-hero-cta')).toBeInViewport({ ratio: 1 })
      if (width < 1024) await expect(page.locator('[aria-controls="lp-menu"]')).toBeInViewport({ ratio: 1 })
      await expectNoHorizontalOverflow(page)
      const top = () => page.locator('main').evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY))
      const before = await top()
      await page.evaluate(() => window.scrollTo(0, 500))
      await expect(page.locator('.lp-header')).toHaveClass(/is-scrolled/)
      await expect(page.locator('.lp-header')).toBeInViewport({ ratio: 1 })
      expect(await top()).toBe(before) // the compact header moves nothing below it
    })
  }
}

test('landing menu: focus moves in, the page behind is out of reach, Escape returns', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setLang(page, 'en')
  await page.goto('/')
  await closeLangPopup(page)
  const toggle = page.locator('[aria-controls="lp-menu"]')
  await toggle.click()
  await expect(page.locator('#lp-menu a').first()).toBeFocused()
  await expect(page.locator('main')).toHaveAttribute('inert', '')
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(page.locator('main')).not.toHaveAttribute('inert')
  // Widened to a desktop with the menu open: it closes and lets the page go.
  await toggle.click()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('main')).not.toHaveAttribute('inert')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
})

test('landing: "Start writing" goes to /start through the curtain', async ({ page }) => {
  await setLang(page, 'hi')
  await page.goto('/')
  await closeLangPopup(page)
  await page.locator('.lp-hero-cta').click()
  await expect(page.locator('.sb-ld')).toBeVisible()
  await expect(page).toHaveURL(/\/start$/)
  await expect(page.locator('.sb-ld')).toHaveCount(0)
  await expect(page.locator('h1')).toBeVisible()
})

test('landing hero: with reduced motion everything is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setLang(page, 'hi')
  await page.goto('/')
  await closeLangPopup(page)
  for (const s of ['.lp-header', '.lp-hero h1', '.lp-hero-cta', '.lp-scene']) {
    await expect(page.locator(s)).toBeVisible()
    expect(await page.locator(s).evaluate((el) => getComputedStyle(el).opacity + getComputedStyle(el).animationName)).toBe('1none')
  }
})

test('issues stage moves on by itself, and again after a pick with the pointer left on it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await setLang(page, 'en')
  await page.goto('/')
  await closeLangPopup(page)
  const rows = page.locator('#issues [role="radio"]')
  const on = () => rows.evaluateAll((els) => els.findIndex((el) => el.getAttribute('aria-checked') === 'true'))
  const first = await on()
  await expect.poll(on, { timeout: 8000 }).not.toBe(first)
  await rows.nth(6).click()
  await page.waitForTimeout(7000)
  expect(await on()).toBe(6) // a pick is given time to be read
  await expect.poll(on, { timeout: 8000 }).toBe(7)
  await expect.poll(on, { timeout: 8000 }).toBe(8)
  // Over the details card it waits.
  await page.locator('#issues aside').hover()
  const held = await on()
  await page.waitForTimeout(6500)
  expect(await on()).toBe(held)
})

// Phone landing: the two hero buttons share a line, the swipe rows move on their own,
// and "Who will define Bharat?" stacks its cards as it does on a desktop.
test.describe('landing on a phone', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await setLang(page, 'en')
    await blockRealOtp(page)
    await page.goto('/')
    await closeLangPopup(page)
  })

  test('the hero has one button, centred and the full width', async ({ page }) => {
    const a = await page.getByRole('link', { name: /Create a narrative now/i }).first().boundingBox()
    await expect(page.getByRole('link', { name: /Why RSS-GPT matters/i })).toHaveCount(0)
    expect(a.x).toBeLessThanOrEqual(18)
    expect(a.x + a.width).toBeGreaterThanOrEqual(360 - 18)
    expect(a.height).toBeGreaterThanOrEqual(60)
  })

  test('a swipe row moves by itself, then another card', async ({ page }) => {
    const row = page.locator('.lp-snap').first()
    await row.scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 120)) // keep it well on screen
    const left = () => row.evaluate((el) => Math.round(el.scrollLeft))
    expect(await left()).toBe(0)
    await expect.poll(left, { timeout: 9000 }).toBeGreaterThan(100)
    const first = await left()
    await expect.poll(left, { timeout: 9000 }).toBeGreaterThan(first + 100)
  })

  test('the Bharat cards stack and pin as the page scrolls', async ({ page }) => {
    await page.locator('#how').scrollIntoViewIfNeeded()
    const cards = page.locator('.lp-stack-card')
    await expect(cards).toHaveCount(5)
    expect(await cards.first().evaluate((el) => getComputedStyle(el).position)).toBe('sticky')
    // Scrolled on past the first card's own height, it is still pinned under the header.
    await cards.first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60))
    await page.evaluate(() => window.scrollBy(0, 260))
    const top = await cards.first().evaluate((el) => Math.round(el.getBoundingClientRect().top))
    expect(top).toBeGreaterThan(70)
    expect(top).toBeLessThan(110)
  })
})

for (const lang of ['hi', 'en']) {
  for (const size of SIZES) {
    test(`landing ${lang} ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await setLang(page, lang)
      await blockRealOtp(page)
      const errors = watchConsole(page)

      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      const h1 = page.locator('h1').first()
      await expect(h1).toBeVisible()
      await expect(h1).toContainText(lang === 'hi' ? 'संगठित हों' : 'Unite and strengthen')

      // Every section renders.
      for (const id of ['issues', 'voices', 'how', 'team', 'faq']) {
        await expect(page.locator(`#${id}`)).toHaveCount(1)
      }
      // Scroll through so lazy images and reveals run, then check width.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 700) {
          window.scrollTo(0, y)
          await new Promise((r) => setTimeout(r, 40))
        }
      })
      await expectNoHorizontalOverflow(page)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: `${SHOTS}/landing-${lang}-${size.name}.png` })
      expect(errors).toEqual([])
    })
  }
}

test('landing language toggle switches every string', async ({ page }) => {
  await setLang(page, 'hi')
  await page.goto('/')
  await closeLangPopup(page)
  await page.getByRole('button', { name: 'English' }).first().click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('h1').first()).toContainText('Unite and strengthen')
})

test('language change: the new language opens in a circle from the button; quick presses and reduced motion are safe', async ({ page }) => {
  const errors = watchConsole(page)
  await setLang(page, 'hi')
  await page.goto('/login')
  const en = page.getByRole('button', { name: 'English' })
  const hi = page.getByRole('button', { name: 'हिंदी' })
  const circles = () => page.evaluate(() => document.getAnimations().filter((a) => a.animationName === 'sb-lang').length)
  await en.click()
  await expect.poll(circles, { intervals: [30] }).toBe(1)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect.poll(circles).toBe(0)
  // Two presses before the page has changed once: the last one wins.
  await page.evaluate(() => { for (const l of ['hi', 'en']) document.querySelector(`button[lang=${l}]`).click() })
  await expect.poll(circles, { intervals: [30] }).toBe(1)
  await expect.poll(circles).toBe(0)
  await expect(en).toHaveAttribute('aria-pressed', 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await hi.click()
  await expect(hi).toHaveAttribute('aria-pressed', 'true')
  expect(await circles()).toBe(0)
  expect(errors).toEqual([])
})

test('FAQ accordion opens one item at a time', async ({ page }) => {
  await setLang(page, 'en')
  await page.goto('/')
  await closeLangPopup(page)
  const faq = page.locator('#faq')
  const buttons = faq.locator('button[aria-expanded]')
  await buttons.nth(1).click()
  await expect(buttons.nth(1)).toHaveAttribute('aria-expanded', 'true')
  await buttons.nth(2).click()
  await expect(buttons.nth(2)).toHaveAttribute('aria-expanded', 'true')
  await expect(buttons.nth(1)).toHaveAttribute('aria-expanded', 'false')
})

for (const size of SIZES) {
  test(`login ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await setLang(page, 'en')
    await blockRealOtp(page)
    const errors = watchConsole(page)
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Phone' })).toHaveAttribute('aria-selected', 'true')
    // Validation runs before any request.
    await page.getByRole('button', { name: 'Send code' }).click()
    await expect(page.getByText('Enter a 10-digit mobile number.')).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await page.screenshot({ path: `${SHOTS}/login-${size.name}.png` })
    expect(errors).toEqual([])
  })

  test(`signup step 1 ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await setLang(page, 'hi')
    await blockRealOtp(page)
    const errors = watchConsole(page)
    await page.goto('/signup')
    await expect(page.getByRole('heading', { name: 'खाता बनाएँ' })).toBeVisible()
    await expect(page.getByText('चरण 1 / 5')).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await page.screenshot({ path: `${SHOTS}/signup1-${size.name}.png` })
    expect(errors).toEqual([])
  })
}

test('signed-out app routes go to log in, removed services go home', async ({ page }) => {
  await page.goto('/write')
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/radio')
  await expect(page).toHaveURL(/\/$/)
})

test('real news feed reaches the backend through the proxy', async ({ request }) => {
  // CI runs no backend (the other tests mock the API or need none).
  test.skip(Boolean(process.env.CI), 'needs the backend running on :8000')
  const res = await request.get('/api/v1/news/?limit=3&include_summary=false')
  expect(res.ok()).toBeTruthy()
  const rows = await res.json()
  expect(Array.isArray(rows)).toBeTruthy()
})

for (const path of ['/', '/login', '/signup']) {
  test(`hit targets are at least 44px on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await setLang(page, 'hi')
    await blockRealOtp(page)
    await page.goto(path)
    // The landing page asks for a language first; measure the page once that is answered
    // (not the pop-up while it eases in).
    if (path === '/') await closeLangPopup(page)
    else await page.waitForTimeout(800)
    await expectHitTargets(page)
  })
}

test('reduced motion: leader rows stand still, and a drag still moves them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setLang(page, 'en')
  await page.goto('/')
  await closeLangPopup(page)
  const track = page.locator('.sb-lc-track').first()
  const x = () => track.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41)
  await page.evaluate(() => document.querySelector('.sb-lc-viewport').scrollIntoView({ block: 'center' }))
  const still = await x()
  await page.waitForTimeout(800)
  expect(await x()).toBe(still) // no drift
  const box = await page.locator('.sb-lc-viewport').first().boundingBox()
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + 400, y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) await page.mouse.move(box.x + 400 - i * 25, y)
  await page.mouse.up()
  await page.waitForTimeout(100)
  expect(Math.abs((await x()) - still)).toBeGreaterThan(100)
  await expect(page).toHaveURL(/\/$/) // the drag opened nothing
})

test('donate, join and contact pages render', async ({ page }) => {
  await setLang(page, 'en')
  for (const path of ['/donate', '/join', '/contact']) {
    const errors = watchConsole(page)
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    await expectNoHorizontalOverflow(page)
    expect(errors).toEqual([])
  }
})


test.describe('language pop-up', () => {
  test('a new visitor gets it with Hindi preselected; English sticks and is preselected next time', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    const dialog = page.getByRole('dialog', { name: /अपनी भाषा चुनें/ })
    await expect(dialog).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
    await expect(dialog.getByRole('radio', { name: /हिंदी/ })).toHaveAttribute('aria-checked', 'true')
    await expect(dialog.getByRole('radio', { name: /हिंदी/ })).toBeFocused()
    await page.screenshot({ path: `${SHOTS}/lang-popup-1440.png` })
    // Picking a card doesn't switch the page yet; Continue does.
    await page.keyboard.press('ArrowRight')
    await expect(dialog.getByRole('radio', { name: /English/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
    await dialog.getByRole('button', { name: 'Continue' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    // The curtain lifts onto the page, already in English, and focus goes to its heading.
    await expect(page.locator('.sb-ld')).toHaveCount(0, { timeout: 5000 })
    await expect(page.locator('h1').first()).toContainText('Unite and strengthen')
    // Every visit asks again, with the last choice preselected.
    await page.reload()
    const again = page.getByRole('dialog', { name: /अपनी भाषा चुनें/ })
    await expect(again).toBeVisible({ timeout: 8000 })
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(again.getByRole('radio', { name: /English/ })).toHaveAttribute('aria-checked', 'true')
  })

  test('Esc keeps the current language; it opens again on the next visit', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
    expect(await page.evaluate(() => localStorage.getItem('rssgpt.lang'))).toBe('hi')
    await page.reload()
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 })
  })

  for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
    test(`phone ${width}x${height}: the language pop-up fits one screen, nothing to scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await expect.poll(async () => {
        const box = await dialog.boundingBox()
        const inner = await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)
        const go = await dialog.getByRole('button', { name: /आगे बढ़ें|Continue/ }).boundingBox()
        return box.y >= 0 && box.y + box.height <= height && go.y + go.height <= height && inner <= 1
          ? 'fits'
          : `dialog ${Math.round(box.y)}..${Math.round(box.y + box.height)} of ${height}, continue ends ${Math.round(go.y + go.height)}, scroll +${inner}`
      }, { timeout: 8000 }).toBe('fits')
    })
  }

  test('phone width: full width, stacked cards, scrolls inside', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // The window's width less a 16px gutter each side (a scrollbar, where the
    // system shows one, takes its share first). Polled: the pop-up eases in, and
    // a slow runner can measure it mid-way.
    await expect.poll(async () => {
      const box = await dialog.boundingBox()
      const inner = await page.evaluate(() => document.documentElement.clientWidth)
      return Math.abs(Math.round(box.width) - (inner - 32))
    }, { timeout: 5000 }).toBeLessThanOrEqual(1)
    const hi = await dialog.getByRole('radio', { name: /हिंदी/ }).boundingBox()
    const en = await dialog.getByRole('radio', { name: /English/ }).boundingBox()
    expect(en.y).toBeGreaterThan(hi.y + hi.height - 1) // stacked
    await page.screenshot({ path: `${SHOTS}/lang-popup-360.png` })
  })

  test('a signed-in visitor gets it too (and is signed out)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('rssgpt.token', 'a1'))
    const me = { id: 'u1', username: 'k', political_party: 'Bharatiya Janata Party', party_position: 'mandal_adhyaksh', state: 'UP', city: 'Ayodhya',
      is_email_verified: false, is_phone_verified: true, auth_providers: ['phone'], created_at: new Date().toISOString(), profile_complete: true }
    await page.route('**/api/v1/**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(route.request().url().includes('/auth/me') ? me : []) }))
    await page.goto('/')
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8000 })
  })
})

test.describe('landing arrival', () => {
  test('curtain, then the language pop-up over it, then the page', async ({ page }) => {
    await setLang(page, 'hi')
    await page.goto('/')
    const curtain = page.locator('.sb-ld.is-intro')
    await expect(curtain).toBeVisible()
    await expect(curtain).toContainText('जय श्री राम')
    // Then the pop-up opens with the curtain still up, and the page stays hidden.
    const dialog = page.getByRole('dialog', { name: /अपनी भाषा चुनें/ })
    await expect(dialog).toBeVisible({ timeout: 4000 })
    await expect(curtain).toBeVisible()
    await expect(page.locator('#root')).toHaveAttribute('inert', '')
    // However long the choice takes, the curtain waits for it (no 12 s timeout).
    await page.waitForTimeout(13000)
    await expect(curtain).toBeVisible()
    await expect(page.getByText('This is taking longer than usual.')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'आगे बढ़ें' }).click()
    await expect(page.locator('.sb-ld')).toHaveCount(0, { timeout: 5000 })
    await expect(page.locator('h1').first()).toBeVisible()
    await expect(page.locator('#root')).not.toHaveAttribute('inert', '')
  })

  test('a signed-in visitor is signed out and has to log in again', async ({ page }) => {
    await setLang(page, 'hi')
    let revoked = null
    await page.route('**/api/v1/**', (route) => {
      const url = route.request().url()
      if (url.includes('/auth/logout')) revoked = route.request().postDataJSON()
      const me = { id: 'u1', username: 'k', profile_complete: true, created_at: new Date().toISOString() }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(url.includes('/auth/me') ? me : {}) })
    })
    await page.goto('/login')
    await page.evaluate(() => {
      localStorage.setItem('rssgpt.token', 'a1')
      localStorage.setItem('rssgpt.refresh', 'r1')
    })
    await page.goto('/')
    await expect.poll(() => page.evaluate(() => localStorage.getItem('rssgpt.token'))).toBeNull()
    expect(await page.evaluate(() => localStorage.getItem('rssgpt.refresh'))).toBeNull()
    await expect.poll(() => revoked).toEqual({ refresh_token: 'r1' })
    await page.goto('/write')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('contact forms', () => {
  test('join: the details go to the team in one request', async ({ page }) => {
    await setLang(page, 'en')
    let body = null
    await page.route('**/api/v1/contact', (route) => {
      body = route.request().postDataJSON()
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"message":"ok"}' })
    })
    await page.goto('/join')
    await page.getByLabel('Your name').fill('Ramesh Kumar')
    await page.getByLabel('Mobile number').fill('9876543210')
    await pick(page, 'State', 'Uttar Pradesh')
    await pick(page, 'City or district', 'Ayodhya')
    await pick(page, 'How would you like to help?', 'Writing')
    await page.getByLabel(/A little about you/).fill('I write in Hindi.')
    await page.getByRole('button', { name: 'Send my details' }).click()
    await expect(page.getByRole('status').getByText('Thank you!')).toBeVisible()
    expect(body).toMatchObject({ kind: 'join', name: 'Ramesh Kumar', phone: '9876543210', state: 'Uttar Pradesh', city: 'Ayodhya', help: 'Writing', message: 'I write in Hindi.' })
    expect(body.website).toBeUndefined()
  })

  test('contact: needs a way to reply and a message; nothing is sent until then', async ({ page }) => {
    await setLang(page, 'en')
    let calls = 0
    await page.route('**/api/v1/contact', (route) => {
      calls++
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"message":"ok"}' })
    })
    await page.goto('/contact')
    await page.getByLabel('Your name').fill('Ramesh')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.getByText('Give a mobile number or an email, so we can reply.')).toBeVisible()
    await expect(page.getByText('Write a message of at least 10 characters.')).toBeVisible()
    expect(calls).toBe(0)
    await page.getByLabel('Email').fill('ramesh@example.com')
    await page.getByLabel('Your message').fill('A question about my posts.')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.getByText('Your message has reached the team. We will reply soon.')).toBeVisible()
    expect(calls).toBe(1)
  })

  test('the landing footer and too many messages', async ({ page }) => {
    await setLang(page, 'en')
    await page.route('**/api/v1/contact', (route) => route.fulfill({ status: 429, contentType: 'application/json', body: '{"detail":"Too many messages."}' }))
    await page.goto('/')
    await closeLangPopup(page)
    // Keyboard, not a pointer click: the smooth scroller can move the page under the pointer.
    await page.locator('footer a[href="/contact"]').first().focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/contact$/)
    await page.getByLabel('Your name').fill('Ramesh')
    await page.getByLabel('Mobile number').fill('9876543210')
    await page.getByLabel('Your message').fill('A question about my posts.')
    await page.getByRole('button', { name: 'Send message' }).click()
    await expect(page.getByText('Too many messages from here. Please try again in a few minutes.')).toBeVisible()
  })
})
