import { expect } from '@playwright/test'

export const SHOTS = process.env.E2E_SHOTS_DIR || 'e2e/screenshots'

/** Start the page in a given UI language (the app reads it from localStorage). */
export async function setLang(page, lang) {
  await page.addInitScript((l) => {
    try {
      localStorage.setItem('rssgpt.lang', l)
    } catch {
      // ignore
    }
  }, lang)
}

/**
 * Collect console errors. Third-party noise that a test machine can't avoid
 * (Google's sign-in script, font CDN) is ignored; everything else fails.
 */
/** The landing page asks for the language on every visit, over the arrival
 *  curtain; close it (keeps the current language) and wait for the page. */
export async function closeLangPopup(page) {
  const dialog = page.getByRole('dialog')
  await dialog.waitFor({ timeout: 8000 })
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
  await page.locator('.sb-ld').waitFor({ state: 'detached', timeout: 5000 })
}

export function watchConsole(page) {
  const errors = []
  // "Failed to load resource" is the browser logging an HTTP status; tests
  // provoke 4xx on purpose, and real failures surface as pageerror or as
  // failing assertions instead.
  const ignore = /accounts\.google\.com|gsi\/|GSI_LOGGER|Failed to load resource|fonts\.(googleapis|gstatic)\.com|favicon|ERR_ABORTED|net::ERR_FAILED/i
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !ignore.test(msg.text())) errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  return errors
}

/** Never let a test send a real OTP (SMS or email). */
export async function blockRealOtp(page) {
  await page.route('**/api/v1/auth/otp/**', (route) => route.abort())
}

export async function expectNoHorizontalOverflow(page) {
  const { scroll, width } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }))
  expect(scroll, `page is ${scroll}px wide in a ${width}px viewport`).toBeLessThanOrEqual(width + 1)
}

/**
 * Every visible control is at least 44px tall (and 24px wide). Links inside a
 * sentence and checkboxes wrapped in their label are exempt, as in WCAG 2.5.8.
 */
export async function expectHitTargets(page) {
  // Measured at rest: a page that is still easing in (the curtain's reveal, a
  // card's rise) is a little smaller than it will be, so on a slow runner a
  // 44px control read 43px. Only animations that end are waited for.
  // Scroll-driven animations (the landing page's) never finish on their own, so only
  // those on the clock are waited for, and for no more than a few seconds.
  await page.evaluate(() => Promise.race([
    Promise.all(
      document.getAnimations()
        .filter((a) => a.timeline === document.timeline && a.effect && a.effect.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]))
  const small = await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('a[href], button, select, input:not([type="checkbox"]):not([type="radio"]), [role="radio"], [role="tab"]')) {
      if (el.closest('[aria-hidden="true"]') || el.closest('p, label')) continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue
      if (el.classList.contains('sr-only-sb') || el.classList.contains('sr-only')) continue
      if (r.height < 43.5 || r.width < 24) {
        out.push(`${el.tagName} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
      }
    }
    return out
  })
  expect(small, 'controls smaller than 44px').toEqual([])
}

/** Picks an option in one of the app's dropdowns (Dropdown), found by its label. */
export async function pick(page, label, option) {
  // The label as written, or with a note after it ("State (optional)").
  const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  await page.getByRole('combobox', { name: new RegExp(`^${esc}( \\(|$)`) }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

/**
 * Focuses a control and makes sure the focus stuck. While the page-transition
 * curtain is up #root is inert and focus() does nothing; on a slow runner a
 * test reaches this line before the curtain has lifted, and a focus() that went
 * nowhere is never repeated. So: wait for the page to be live, then focus until
 * the control really has it.
 */
export async function focusWhenReady(page, locator) {
  await expect(page.locator('#root')).not.toHaveAttribute('inert')
  await expect(async () => {
    await locator.focus()
    await expect(locator).toBeFocused({ timeout: 1000 })
  }).toPass({ timeout: 15_000 })
}
