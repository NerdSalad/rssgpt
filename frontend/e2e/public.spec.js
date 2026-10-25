// Read-only pages against the real backend. No OTP is ever sent.
import { expect, test } from '@playwright/test'
import { blockRealOtp, expectHitTargets, expectNoHorizontalOverflow, SHOTS, setLang, watchConsole } from './helpers'

const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
]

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
      await expect(h1).toContainText(lang === 'hi' ? 'राष्ट्र की बात' : "The nation's cause")

      // Every section renders.
      for (const id of ['issues', 'try', 'voices', 'faq']) {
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
  await page.getByRole('button', { name: 'English' }).first().click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('h1').first()).toContainText("The nation's cause")
})

test('FAQ accordion opens one item at a time', async ({ page }) => {
  await setLang(page, 'en')
  await page.goto('/')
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
    await expect(page.getByText('चरण 1 / 4')).toBeVisible()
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
    await page.waitForTimeout(800)
    await expectHitTargets(page)
  })
}

test('reduced motion: carousels become scrollable, copies hidden', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setLang(page, 'en')
  await page.goto('/')
  const viewport = page.locator('.sb-lc-viewport').first()
  await expect(viewport).toHaveCSS('overflow-x', 'auto')
  await expect(page.locator('.sb-lc-copy').first()).toBeHidden()
  await expect(page.locator('.sb-lc-track').first()).toHaveCSS('animation-name', 'none')
})

test('donate and join pages render', async ({ page }) => {
  await setLang(page, 'en')
  for (const path of ['/donate', '/join']) {
    const errors = watchConsole(page)
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    await expectNoHorizontalOverflow(page)
    expect(errors).toEqual([])
  }
})
