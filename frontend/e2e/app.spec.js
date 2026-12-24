// Signed-in flows against a fake backend (page.route), shaped like the real
// FastAPI responses in backend/schemas. No request reaches the real API.
import { expect, test } from '@playwright/test'
import { pick, expectHitTargets, expectNoHorizontalOverflow, focusWhenReady, SHOTS, setLang, watchConsole, closeLangPopup } from './helpers'

const NOW = () => new Date().toISOString().replace('Z', '')

function fakeBackend() {
  const state = {
    user: null,
    posts: [],
    otpSends: 0,
    patches: [],
    generateBodies: [],
    answers: {},
    answerPuts: [],
    positionGroups: [],
  }
  const question = (id, order, compulsory = false) => ({
    id: `q-${id}`,
    question_id: id,
    question_text: `Question ${id}`,
    question_text_hi: `प्रश्न ${id}`,
    options: [`${id} first`, `${id} second`],
    options_hi: [`${id} पहला`, `${id} दूसरा`],
    default_option: `${id} first`,
    is_compulsory: compulsory,
    display_order: order,
    category: 'party',
    answer_type: 'single_select',
    is_required: false,
    is_active: true,
    version: 1,
    created_at: NOW(),
    updated_at: NOW(),
  })
  const userPublic = () => ({
    id: 'u1',
    username: 'user_76543210',
    full_name: state.user.full_name ?? null,
    email: state.user.email ?? null,
    phone: 'phone' in state.user ? state.user.phone : '+919876543210',
    political_party: 'Bharatiya Janata Party',
    party_position: state.user.party_position ?? '',
    state: state.user.state ?? null,
    city: state.user.city ?? null,
    date_of_birth: state.user.date_of_birth ?? null,
    party_level: state.user.party_level ?? null,
    morcha_post: state.user.morcha_post ?? null,
    area: state.user.area ?? null,
    ui_lang: state.user.ui_lang ?? null,
    // As the backend: a role, a place, and a name, email and phone.
    is_guest: Boolean(state.user.is_guest),
    guest_audience: state.user.guest_audience ?? null,
    profile_complete: Boolean(state.user.is_guest) || Boolean(
      state.user.party_position && state.user.state && state.user.city &&
      state.user.full_name?.trim() && state.user.email && ('phone' in state.user ? state.user.phone : true),
    ),
    is_email_verified: false,
    is_phone_verified: true,
    auth_providers: ['phone'],
    created_at: NOW(),
  })
  const tokens = () => ({
    access_token: 'a1',
    refresh_token: 'r1',
    token_type: 'bearer',
    access_expires_at: NOW(),
    refresh_expires_at: NOW(),
  })
  const news = [
    { id: 'n1', news_id: 'news_1', headline: 'राम मंदिर परिसर में नए सेवा केंद्र का उद्घाटन', description: 'अयोध्या', summary: '', source_name: 'BJP', source_url: 'https://youtu.be/x1', published_at: NOW(), language: null, tags: [], embedding_ref: null, tenant_id: 3, tenant_slug: 'bjp', content_type: 'news', created_at: NOW(), updated_at: NOW() },
    { id: 'n2', news_id: 'news_2', headline: 'कांग्रेस का केंद्र पर हमला', description: 'प्रेस वार्ता', summary: '', source_name: 'INC', source_url: 'https://youtu.be/x2', published_at: NOW(), language: null, tags: [], embedding_ref: null, tenant_id: 1, tenant_slug: 'congress', content_type: 'press_conference', created_at: NOW(), updated_at: NOW() },
  ]
  const postResponse = (p) => ({
    id: p.id,
    user_id: 'u1',
    news_id: p.news_id,
    content: p.content,
    hashtags: [],
    status: p.status,
    generation_meta: {
      profile_used: { target_platform: 'X', post_language: 'hi', voice: 'Write in the speaking style of Narendra Modi, Prime Minister.' },
      retrieval_snapshot: { chunks: [{ video_title: 'BJP press briefing', video_link: 'https://youtu.be/v' }] },
      research: { claims: [{ sources: ['https://pib.gov.in/release/1'] }] },
      // A BJP topic post of sir's Prompt 2 (two pages), when the test sets state.topicParts.
      ...(p.parts ? { topic_flow: true, stance: 'support', post_parts: p.parts } : {}),
    },
    translations: {},
    published_at: null,
    created_at: p.created_at,
    updated_at: p.created_at,
    previous_content: p.previous_content ?? null,
    refined_at: p.refined_at ?? null,
    refined_is_live: null,
  })

  async function handle(route) {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname.replace(/^\/api\/v1/, '')
    const method = req.method()
    const body = req.postDataJSON?.() ?? null
    const json = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

    if (path === '/auth/otp/send') {
      state.otpSends++
      return json({ message: 'sent', channel: 'phone', target: '+919876543210', delivery: 'sms', resend_after: 30, dev_otp: '123456' })
    }
    if (path === '/auth/otp/verify') {
      if (body.otp_code !== '123456') return json({ detail: { code: 'invalid_otp', message: 'Wrong code.' } }, 400)
      state.user = state.user || {}
      return json({ user: userPublic(), tokens: tokens() })
    }
    if (path === '/auth/me' && method === 'GET') return state.user ? json(userPublic()) : json({ detail: 'no' }, 401)
    if (path === '/auth/me' && method === 'PATCH') {
      state.patches.push(body)
      Object.assign(state.user, body, body.phone ? { phone: `+91${body.phone}` } : {})
      return json(userPublic())
    }
    if (path === '/auth/logout') return json({ message: 'ok' })
    if (path === '/auth/guest') {
      state.guestBodies = [...(state.guestBodies || []), body]
      state.user = { is_guest: true, guest_audience: body.audience === 'sangh' ? 'sangh' : 'neta', party_position: 'rashtriya_pravakta', party_level: 'national', phone: null }
      return json({ user: userPublic(), tokens: tokens() })
    }
    if (path === '/news/') return json(state.news || news)
    if (path === '/news/sangh') return json(state.sangh || [])
    if (path === '/news/sangh/brief') return json(state.sangh || [])
    if (path === '/news/sangh/brief/count') return json({ count: (state.sangh || []).length })
    if (path === '/posts/daily-quota') {
      const used = state.posts.filter((p) => p.status === 'published').length
      return json({ daily_used: used, daily_limit: 5, daily_remaining: 5 - used, reset_at: NOW(), total_posts: state.posts.length })
    }
    if (path === '/posts/warm') return json({ ready: true, ms: 1 })
    if (path === '/questions/party') {
      return json(Array.from({ length: 10 }, (_, i) => question(`party_bjp_q${i + 1}`, i + 1, i === 9)))
    }
    if (path === '/questions/position') {
      const group = url.searchParams.get('group')
      state.positionGroups.push(group)
      const slug = group.toLowerCase().replace(/\s+/g, '_')
      return json(Array.from({ length: 5 }, (_, i) => question(`pos_bjp_${slug}_q${i + 1}`, i + 1)))
    }
    if (path === '/profile/answers' && method === 'GET') {
      return json(Object.entries(state.answers).map(([question_id, answer]) => ({ question_id, answer })))
    }
    if (path === '/profile/answers' && method === 'PUT') {
      state.answerPuts.push(body)
      Object.assign(state.answers, body.answers)
      return json([])
    }
    if (path === '/posts/generate') {
      state.generateBodies.push(body)
      // `state.unlimited`: the server's UNLIMITED_POSTS, a story written as often as wanted.
      if (!state.unlimited && state.posts.some((p) => p.news_id === body.news_id)) {
        return json({ detail: { error: 'duplicate_news_today', message: 'dup' } }, 409)
      }
      const p = {
        id: `p${state.posts.length + 1}`,
        news_id: body.news_id,
        content: 'राम मंदिर में सेवा का नया अध्याय\n\nआज अयोध्या में सेवा केंद्र खुला। यह हमारी संस्कृति और सेवा का संकल्प है।\n\n#जय_श्री_राम #अयोध्या',
        status: 'draft',
        created_at: NOW(),
        ...(state.topicParts ? { content: state.topicParts.text, parts: state.topicParts.parts } : {}),
      }
      state.posts.unshift(p)
      return json({ post: postResponse(p), references: [], retrieval_snapshot_id: 'rs_1', retrieval_reused: false })
    }
    const tr = path.match(/^\/posts\/(\w+)\/translate$/)
    if (tr && method === 'POST') {
      return json({ translated_content: 'A new chapter of seva at the Ram Mandir\n\nThe service centre is open.\n\n#JaiShreeRam', target_language: body.target_language })
    }
    const refine = path.match(/^\/posts\/(\w+)\/regenerate$/)
    if (refine) {
      const p = state.posts.find((x) => x.id === refine[1])
      p.previous_content = p.content
      p.content = 'छोटा रूप\n\nसेवा केंद्र खुला। जय श्री राम।\n\n#अयोध्या'
      p.refined_at = NOW()
      return json({ post: postResponse(p), references: [], retrieval_snapshot_id: 'rs_1', retrieval_reused: true })
    }
    if (path === '/posts/' && method === 'GET') return json(state.posts.map(postResponse))
    const one = path.match(/^\/posts\/(\w+)$/)
    if (one && method === 'PATCH') {
      const p = state.posts.find((x) => x.id === one[1])
      if (body.status) p.status = body.status
      return json(postResponse(p))
    }
    if (one && method === 'DELETE') {
      state.posts = state.posts.filter((x) => x.id !== one[1])
      return json({ message: 'archived' })
    }
    return json({ detail: `unmocked ${method} ${path}` }, 404)
  }

  return { state, handle }
}

// From the written narrative to its image ('Back to image', top left); a narrative that opens
// as its image already (one written earlier today) needs no click.
async function toImage(page) {
  const back = page.getByRole('button', { name: '← Back to image' })
  const card = page.getByLabel('The narrative as an image')
  await expect(back.or(card).first()).toBeVisible()
  if (await back.isVisible()) await back.click()
}

test('signup → OTP → role → area → write → generate → refine → posts → settings', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await setLang(page, 'en')
  const api = fakeBackend()
  await page.route('**/api/v1/**', api.handle)
  // Share opens a new tab; keep it from leaving the test machine.
  await context.route(/twitter\.com|wa\.me|reddit\.com|facebook\.com/, (route) => route.fulfill({ status: 200, body: 'ok' }))
  const errors = watchConsole(page)

  // Step 1
  await page.goto('/signup?voice=modi')
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Send code' }).click()

  // Step 2: wrong code shakes, right code signs in
  await expect(page.getByRole('heading', { name: 'Enter the code' })).toBeVisible()
  await expect(page).toHaveURL(/step=2/)
  await expect(page).toHaveURL(/voice=modi/)
  await page.getByLabel('Digit 1').pressSequentially('000000')
  await expect(page.getByText("That code didn't match")).toBeVisible()
  await page.getByLabel('Digit 1').click()
  for (let i = 0; i < 6; i++) await page.keyboard.press('Backspace')
  await page.getByLabel('Digit 1').pressSequentially('123456')

  // Step 3: a phone sign-up must give its name and email; nothing is skipped.
  await expect(page.getByRole('heading', { name: 'Your details' })).toBeVisible()
  await expect(page).toHaveURL(/step=3/)
  await expect(page.getByLabel('Mobile number')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Enter your full name.')).toBeVisible()
  await page.getByLabel('Full name').fill('Ramesh Kumar')
  await page.getByLabel('Email').fill('ramesh@example.com')
  await page.getByRole('button', { name: 'Continue' }).click()
  expect(api.state.patches.at(-1)).toMatchObject({ full_name: 'Ramesh Kumar', email: 'ramesh@example.com' })

  // Step 4
  await expect(page.getByRole('heading', { name: 'Party & role' })).toBeVisible()
  await expect(page).toHaveURL(/step=4/)
  await pick(page, 'Level', 'Mandal')
  await page.getByRole('button', { name: 'Continue' }).click()

  // Step 5
  await expect(page.getByRole('heading', { name: 'Where you serve' })).toBeVisible()
  await pick(page, 'State', 'Uttar Pradesh')
  await pick(page, 'City or district', 'Ayodhya')
  await page.getByRole('button', { name: 'Create account' }).click()

  // The 'signup' curtain names the role just picked, then lifts onto /write.
  const curtain = page.locator('.sb-ld')
  await expect(curtain).toBeVisible()
  // The visible text (screen readers get the single status line instead). All three read
  // in one step: the curtain only stays up a second or two, and on a slow runner one
  // assertion after another outlasted it.
  await expect.poll(() => page.evaluate(() => {
    const c = document.querySelector('.sb-ld')
    if (!c) return false
    const text = (sel) => c.querySelector(sel)?.textContent || ''
    return text('.sb-ld-headline').includes('Welcome!')
      && /Role saved: Mandal/.test(text('.sb-ld-content'))
      && text('[role="status"]').includes('Welcome!')
  }), { timeout: 15_000, intervals: [50, 100, 200] }).toBe(true)
  await page.screenshot({ path: `${SHOTS}/loader-signup.png` })
  await expect(curtain).toHaveCount(0, { timeout: 10_000 })

  // No preference questions after sign-up (left out for now): straight to /write, which keeps ?voice=.
  await expect(page).toHaveURL(/\/write\?voice=modi/)
  await expect(page).not.toHaveURL(/\/welcome/)
  expect(api.state.answerPuts.length).toBe(0)
  // After the diya: neta or swayamsevak. A politician, as before.
  await page.getByRole('dialog', { name: 'How will you write?' }).getByRole('button', { name: 'Continue' }).click()
  const patch = api.state.patches.at(-1)
  expect(patch).toMatchObject({ political_party: 'bjp', party_level: 'mandal', state: 'Uttar Pradesh', city: 'Ayodhya' })
  expect(patch.party_position).toMatch(/^mandal_/)
  expect(api.state.otpSends).toBe(1)

  // Page one: the feed. Picking a story opens page two, the writer.
  await expect(page.getByRole('heading', { name: 'Party narratives' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Party narratives/ })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: /राम मंदिर परिसर में नए सेवा केंद्र का उद्घाटन/ }).click()
  await expect(page).toHaveURL(/story=n1/)
  // The picked story opens with its full context above the preview.
  await expect(page.getByRole('heading', { name: 'राम मंदिर परिसर में नए सेवा केंद्र का उद्घाटन' })).toBeVisible()
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  await page.getByRole('button', { name: 'Text narrative →', exact: true }).click()

  // Generated post: headline, body and saffron hashtags; sources from research + retrieval.
  const preview = page.locator('article').filter({ hasText: 'सेवा केंद्र खुला' }).first()
  await expect(preview.getByText('राम मंदिर में सेवा का नया अध्याय')).toBeVisible()
  await expect(preview.locator('.text-saffron-deep')).toContainText('#जय_श्री_राम')
  await expect(preview.getByRole('link', { name: 'pib.gov.in' })).toBeVisible()
  // Hindi by default, even with the app in English.
  // WhatsApp is the first platform now; X comes last.
  expect(api.state.generateBodies[0]).toMatchObject({ news_id: 'n1', platform: 'whatsapp', language: 'hi' })
  await page.screenshot({ path: `${SHOTS}/write-generated.png`, fullPage: true })

  // Once written, what can be done with it takes the right column: a button per platform, copy, regenerate.
  await expect(page.getByRole('button', { name: 'Regenerate narrative' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy narrative' })).toBeVisible()

  // Refine once; then the refine box is gone and the version switch appears.
  await page.getByLabel('Refine the narrative').fill('make it shorter')
  await page.getByRole('button', { name: 'Send refinement' }).click()
  await expect(page.getByText('छोटा रूप')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Switch version' })).toBeVisible()

  // Translate shows the post in English and back; copy and share follow what is shown.
  await page.getByRole('button', { name: 'Translate to English' }).click()
  await expect(page.getByText('The service centre is open.')).toBeVisible()
  await page.getByRole('button', { name: 'Show original' }).click()
  await expect(page.getByText('छोटा रूप')).toBeVisible()

  // Reddit: its button opens Reddit's form with the headline as its title.
  const redditTab = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Reddit', exact: true }).click()
  const reddit = await redditTab
  expect(reddit.url()).toContain('reddit.com/submit')
  expect(new URL(reddit.url()).searchParams.get('title')).toBeTruthy()
  await reddit.close()

  // Sharing to X marks it posted.
  const popup = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'X', exact: true }).click()
  await (await popup).close()

  // My narratives
  await page.getByRole('link', { name: 'My narratives' }).first().click()
  await expect(page.getByRole('heading', { name: 'My narratives' })).toBeVisible()
  await expect(page.getByText('Today', { exact: true })).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/posts.png`, fullPage: true })

  // Settings: the role picker, language cards
  await page.getByRole('link', { name: 'Settings' }).first().click()
  await expect(page.getByLabel('Level', { exact: true })).toHaveAttribute('data-value', 'mandal')
  await page.getByRole('tab', { name: 'Language' }).click()
  await page.getByText('हिंदी', { exact: true }).last().click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await page.screenshot({ path: `${SHOTS}/settings-hi.png`, fullPage: true })

  expect(errors).toEqual([])
})

test('phone layout: bottom tab bar and sticky write button, no overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setLang(page, 'hi')
  const api = fakeBackend()
  api.state.user = { party_position: 'karyakarta', party_level: 'booth', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Ramesh Kumar', email: 'r@example.com' }
  await page.addInitScript(() => localStorage.setItem('rssgpt.token', 'a1'))
  await page.route('**/api/v1/**', api.handle)
  const errors = watchConsole(page)

  await page.goto('/write')
  await expect(page.getByRole('navigation').last()).toBeVisible()
  // The feed fits the phone, then a story opens the writer.
  await expectNoHorizontalOverflow(page)
  await page.getByRole('button', { name: /राम मंदिर परिसर/ }).click()
  const sticky = page.locator('.app-sticky-write')
  await expect(sticky).toBeVisible()
  await expect(sticky.getByRole('button', { name: 'नैरेटिव लिखें' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await expectHitTargets(page)
  await page.screenshot({ path: `${SHOTS}/write-phone-hi.png` })
  for (const path of ['/posts', '/settings']) {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await expectHitTargets(page)
  }
  expect(errors).toEqual([])
})

test('login with a new number signs up and goes to the role step', async ({ page }) => {
  await setLang(page, 'en')
  const api = fakeBackend()
  api.state.user = null
  const purposes = []
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url())
    const body = route.request().postDataJSON?.() ?? null
    if (url.pathname.endsWith('/auth/otp/send')) {
      purposes.push(body.purpose)
      if (body.purpose === 'login_verify') {
        return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ detail: { code: 'no_account', message: 'No account.' } }) })
      }
    }
    if (url.pathname.endsWith('/auth/otp/verify')) purposes.push(`verify:${body.purpose}`)
    return api.handle(route)
  })
  await page.goto('/login')
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByRole('button', { name: 'Send code' }).click()
  // No dead end: the code is sent as a sign-up code instead.
  await expect(page.getByLabel('Digit 1')).toBeVisible()
  await page.getByLabel('Digit 1').fill('123456')
  // A new account has no role yet, so it lands on the role step.
  await expect(page).toHaveURL(/\/signup\?step=3/)
  expect(purposes).toEqual(['login_verify', 'signup_verify', 'verify:signup_verify'])
})

test('local testing: the Skip OTP button gets past the code wall to the details step, with a made-up number', async ({ page }) => {
  await setLang(page, 'en')
  const api = fakeBackend()
  await page.route('**/api/v1/**', api.handle)
  await page.goto('/signup')
  await page.getByRole('button', { name: /Skip OTP/ }).click()
  await expect(page).toHaveURL(/step=3/)
  expect(api.state.otpSends).toBe(1)
  await expect(page.getByLabel('Full name')).toBeVisible()
})

test('sign-up role step on a phone: level is a dropdown, the posts are compact cards, a chosen post brings a floating Continue', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await setLang(page, 'en')
  const api = fakeBackend()
  await page.route('**/api/v1/**', api.handle)
  await page.goto('/signup')
  await page.getByRole('button', { name: /Skip OTP/ }).click()
  await page.getByLabel('Full name').fill('Ramesh Kumar')
  await page.getByLabel('Email').fill('ramesh@example.com')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Party & role' })).toBeVisible()
  // Level is a dropdown now, not a row of pills.
  await expect(page.getByRole('radio', { name: 'Mandal' })).toHaveCount(0)
  await pick(page, 'Level', 'District')
  // Nothing chosen by hand yet: no floating button, only the one at the foot.
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(1)
  await page.screenshot({ path: `${SHOTS}/signup-role-phone.png` })
  // Two to a row on a phone (once the cards have risen into place).
  await page.waitForTimeout(900)
  const cards = page.getByRole('radio')
  const a = await cards.nth(0).boundingBox()
  const b = await cards.nth(1).boundingBox()
  expect(Math.abs(a.y - b.y)).toBeLessThan(4)
  await cards.nth(1).click()
  // The foot's own button is out of view: the floating one shows.
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(2)
  await page.screenshot({ path: `${SHOTS}/signup-role-phone-picked.png` })
  await page.getByRole('button', { name: 'Continue' }).last().click()
  await expect(page).toHaveURL(/step=5/)
})

test('signup: existing account steers to log in', async ({ page }) => {
  await setLang(page, 'en')
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({ detail: { code: 'account_exists', message: 'exists' } }),
    }),
  )
  await page.goto('/signup')
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Send code' }).click()
  await expect(page.getByText('You already have an account with this number or email.')).toBeVisible()
  await page.getByRole('link', { name: 'Log in instead' }).click()
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByLabel('Mobile number')).toHaveValue('9876543210')
})

function signedIn(page, api, lang = 'en') {
  api.state.user = { party_position: 'mandal_adhyaksh', party_level: 'mandal', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Ramesh Kumar', email: 'r@example.com' }
  return Promise.all([
    setLang(page, lang),
    page.addInitScript(() => localStorage.setItem('rssgpt.token', 'a1')),
    page.route('**/api/v1/**', api.handle),
  ])
}

test('settings → preferences: defaults pre-selected, saved as English options', async ({ page }) => {
  const api = fakeBackend()
  api.state.answers = { party_bjp_q2: 'party_bjp_q2 second' }
  await signedIn(page, api, 'hi')
  const errors = watchConsole(page)

  await page.goto('/settings?tab=preferences')
  await expect(page.getByRole('tab', { name: 'पसंद' })).toHaveAttribute('aria-selected', 'true')
  // Role group comes from the role: mandal_adhyaksh -> Mandal.
  await expect(page.getByRole('heading', { name: 'आपकी भूमिका: मंडल' })).toBeVisible()
  expect(api.state.positionGroups).toContain('Mandal')

  // Hindi labels; the saved answer and the defaults are selected.
  const q1 = page.getByRole('radiogroup', { name: /प्रश्न party_bjp_q1$/ })
  await expect(q1.getByRole('radio', { name: /party_bjp_q1 पहला/ })).toHaveAttribute('aria-checked', 'true')
  const q2 = page.getByRole('radiogroup', { name: /प्रश्न party_bjp_q2$/ })
  await expect(q2.getByRole('radio', { name: /party_bjp_q2 दूसरा/ })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('ज़रूरी')).toBeVisible() // q10 is compulsory
  await expect(page.getByRole('radiogroup')).toHaveCount(15)

  // Keyboard: arrows move the selection inside a group.
  // Focus is made to stick first (the page may still be under the curtain, which is inert).
  await focusWhenReady(page, q1.getByRole('radio', { name: /party_bjp_q1 पहला/ }))
  await page.keyboard.press('ArrowRight')
  await expect(q1.getByRole('radio', { name: /party_bjp_q1 दूसरा/ })).toHaveAttribute('aria-checked', 'true')

  await page.getByRole('button', { name: 'पसंद सहेजें' }).click()
  await expect(page.getByText('सहेज लिया।', { exact: false })).toBeVisible()
  const put = api.state.answerPuts.at(-1)
  expect(put.user_id).toBe('u1')
  expect(put.source).toBe('profile_update')
  expect(put.answers.party_bjp_q1).toBe('party_bjp_q1 second') // English value, not the Hindi label
  expect(Object.keys(put.answers)).toHaveLength(15)
  await expectNoHorizontalOverflow(page)
  await page.screenshot({ path: `${SHOTS}/settings-preferences-hi.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('/write: no voice questions and no tone picker; the language is the only choice left', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const api = fakeBackend()
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('button', { name: /राम मंदिर परिसर/ }).click()
  await expect(page.getByText('Your voice', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Opens with')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Party stance for this narrative' })).toHaveCount(0)
  await expect(page.getByText('Tone', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Inspiring' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  await page.getByRole('button', { name: 'Text narrative →', exact: true }).click()
  await expect(page.getByText('सेवा केंद्र खुला', { exact: false })).toBeVisible()
  const body = api.state.generateBodies.at(-1)
  expect(body.profile_overrides).toBeUndefined()
  expect(body.voice).toBeUndefined()
})

test('after creating the account it goes straight to the hot issues (the questions page is opened by hand); no fine-tune link on sign-up', async ({ page }) => {
  const api = fakeBackend()
  // Signed up with Google: an email and a name, no phone.
  api.state.user = { email: 'g@example.com', full_name: 'Google Name', phone: null }
  await setLang(page, 'en')
  await page.addInitScript(() => localStorage.setItem('rssgpt.token', 'a1'))
  await page.route('**/api/v1/**', api.handle)
  await page.goto('/signup?step=3')
  await expect(page.getByLabel('Full name')).toHaveValue('Google Name')
  await expect(page.getByLabel('Email')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Enter a 10-digit mobile number.')).toBeVisible()
  await page.getByLabel('Mobile number').fill('9876500000')
  await page.getByRole('button', { name: 'Continue' }).click()
  expect(api.state.patches.at(-1)).toMatchObject({ full_name: 'Google Name', phone: '9876500000' })
  await pick(page, 'Level', 'Mandal')
  await page.getByRole('button', { name: 'Continue' }).click()
  await pick(page, 'State', 'Uttar Pradesh')
  await pick(page, 'City or district', 'Ayodhya')
  await expect(page.getByRole('button', { name: /Fine-tune/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Create account' }).click()
  // Sign-up goes straight to the hot issues now; the questions page is still there, opened by hand.
  await expect(page).toHaveURL(/\/topics/, { timeout: 10_000 })
  await page.locator('.sb-ld').waitFor({ state: 'detached', timeout: 10_000 })
  await page.goto('/welcome')
  await expect(page.getByRole('heading', { name: 'How you speak for the party' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Your role/ })).toBeVisible()
  await page.locator('.sb-ld').waitFor({ state: 'detached', timeout: 10_000 })
  // The save button sits in the first card's header too, in view without scrolling.
  await expect(page.getByRole('button', { name: 'Save and start writing' })).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Save and start writing' }).first()).toBeInViewport()
  // Pressed from the end of the page, it saves too.
  await page.getByRole('button', { name: 'Save and start writing' }).last().scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Save and start writing' }).last().click()
  // A short "Let's begin" curtain, then the hot issues from their top.
  await expect(page.locator('.sb-ld .sb-ld-headline')).toContainText("Let's begin")
  await expect(page).toHaveURL(/\/topics$/)
  await expect(page.locator('.sb-ld')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  expect(api.state.answerPuts.length).toBe(1)
})


test('/write feed: tabs, whole rows a page, pagination, search, back to the same page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const api = fakeBackend()
  const now = new Date().toISOString()
  api.state.news = Array.from({ length: 30 }, (_, i) => ({
    id: `s${i + 1}`, news_id: `news_s${i + 1}`, headline: `Story number ${i + 1}`, description: 'd',
    summary: `Summary of story ${i + 1}.`, source_name: 'BJP', source_url: null, published_at: now, language: null,
    tags: [], embedding_ref: null, tenant_id: 3, tenant_slug: 'bjp', content_type: 'news', created_at: now, updated_at: now,
  }))
  await signedIn(page, api)
  await page.goto('/write')
  await expect(page.getByRole('radio', { name: /Party narratives[\s\S]*30/ })).toBeVisible()
  // Three across: the top story and three whole rows, then three rows a page.
  await expect(page.getByRole('button', { name: /Story number/ })).toHaveCount(10)
  await page.getByRole('button', { name: 'Page 3' }).click()
  await expect(page).toHaveURL(/page=3/)
  await expect(page.getByRole('button', { name: /Story number/ })).toHaveCount(9)
  await expect(page.getByRole('button', { name: /Story number 25/ })).toBeVisible()
  await page.getByRole('button', { name: /Story number 25/ }).click()
  await expect(page).toHaveURL(/story=s25/)
  await page.getByRole('button', { name: '← All narratives' }).click()
  await expect(page).toHaveURL(/page=3/)
  await expect(page.getByRole('button', { name: /Story number 25/ })).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/write-feed.png`, fullPage: true })
  // Search narrows the feed and goes back to page one.
  await page.getByPlaceholder('Search narratives').fill('number 7')
  await expect(page.getByRole('button', { name: /Story number/ })).toHaveCount(1)
  // The opposition tab holds the opposition's stories only.
  await page.getByPlaceholder('Search narratives').fill('')
  await page.getByRole('radio', { name: /Opposition narratives/ }).click()
  await expect(page.getByRole('button', { name: /Story number/ })).toHaveCount(0)
})

test('/write feed: the opposition tab filters by party from one dropdown (All, Congress, SP)', async ({ page }) => {
  const api = fakeBackend()
  const base = { description: 'd', summary: '', source_name: '', source_url: '', language: null, tags: [], embedding_ref: null, content_type: 'news', published_at: new Date().toISOString().replace('Z', ''), scope: 'national' }
  api.state.news = [
    { ...base, id: 'b1', news_id: 'b1', headline: 'Party story', tenant_id: 3, tenant_slug: 'bjp' },
    { ...base, id: 'c1', news_id: 'c1', headline: 'Congress story one', tenant_id: 1, tenant_slug: 'congress' },
    { ...base, id: 'c2', news_id: 'c2', headline: 'Congress story two', tenant_id: 1, tenant_slug: 'congress' },
    { ...base, id: 'p1', news_id: 'p1', headline: 'SP story one', tenant_id: 2, tenant_slug: 'samajwadi' },
  ]
  await setLang(page, 'en')
  await signedIn(page, api)
  await page.goto('/write')
  // The party tab has no filter.
  await expect(page.getByRole('combobox', { name: 'Filter opposition stories' })).toHaveCount(0)
  await page.getByRole('radio', { name: /Opposition narratives/ }).click()
  await expect(page.getByRole('combobox', { name: 'Filter opposition stories' })).toBeVisible()
  const choose = (name) => pick(page, 'Filter opposition stories', name)
  await expect(page.getByText('Party story')).toHaveCount(0)
  await expect(page.getByText(/Congress story/)).toHaveCount(2)
  await expect(page.getByText('SP story one')).toHaveCount(1)
  await choose('Samajwadi Party (1)')
  await expect(page.getByText('SP story one')).toHaveCount(1)
  await expect(page.getByText(/Congress story/)).toHaveCount(0)
  await choose('Congress (2)')
  await expect(page.getByText(/Congress story/)).toHaveCount(2)
  await expect(page.getByText('SP story one')).toHaveCount(0)
  await choose('All opposition (3)')
  await expect(page.getByText('SP story one')).toHaveCount(1)
  await expect(page.getByText(/Congress story/)).toHaveCount(2)
})

test('/write feed: an opposition story shows once, and a party only lists the states it has stories in', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const api = fakeBackend()
  const base = { description: 'd', summary: '', source_name: '', source_url: '', language: null, tags: [], embedding_ref: null, content_type: 'news', published_at: new Date().toISOString().replace('Z', '') }
  api.state.news = [
    { ...base, id: 'p1', news_id: 'p1', headline: 'SP national story', tenant_id: 2, tenant_slug: 'samajwadi', scope: 'national' },
    { ...base, id: 'c1', news_id: 'c1', headline: 'Congress UP story', tenant_id: 1, tenant_slug: 'congress', scope: 'state', region: 'Uttar Pradesh' },
    // The first story is the dark top card, which has no mark; these two are ordinary cards.
    { ...base, id: 'p2', news_id: 'p2', headline: 'Cycle rally', tenant_id: 2, tenant_slug: 'samajwadi', scope: 'national' },
    { ...base, id: 'c2', news_id: 'c2', headline: 'Hand rally', tenant_id: 1, tenant_slug: 'congress', scope: 'state', region: 'Uttar Pradesh' },
    { ...base, id: 'b1', news_id: 'b1', headline: 'BJP MP story', tenant_id: 3, tenant_slug: 'bjp', scope: 'state', region: 'Madhya Pradesh' },
  ]
  await setLang(page, 'en')
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('radio', { name: /Opposition narratives/ }).click()
  const choose = (name) => pick(page, 'Filter opposition stories', name)
  await choose('Samajwadi Party (2)')
  await expect(page.getByText('SP national story')).toHaveCount(1)
  // The SP's national story is not copied under a state.
  await page.getByRole('radio', { name: /State/ }).click()
  await expect(page.getByText('SP national story')).toHaveCount(0)
  // The Congress: Uttar Pradesh only, no Madhya Pradesh in the list (its only MP story is the BJP's).
  await choose('Congress (2)')
  await expect(page.getByText('Congress UP story')).toHaveCount(1)
  const states = page.getByRole('combobox', { name: 'Pick a state' })
  await states.click()
  await expect(page.getByRole('option', { name: /Uttar Pradesh/ })).toBeVisible()
  await expect(page.getByRole('option', { name: /Madhya Pradesh/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(900) // the chips' entrance
  await page.screenshot({ path: `${SHOTS}/feed-filter-bar.png`, clip: { x: 350, y: 70, width: 1090, height: 220 } })
  // Each card carries its party's mark: the hand on the Congress's, the bicycle on the SP's, the lotus on the BJP's.
  await expect(page.locator('.party-mark')).toHaveCount(1)
  expect(await page.locator('.party-mark').first().evaluate((el) => el.style.getPropertyValue('--mark'))).toContain('inc-hand')
  await page.getByRole('radio', { name: /National/ }).click()
  await choose('All opposition (2)')
  await expect(page.getByText('SP national story')).toBeVisible()
  expect(await page.locator('.party-mark').first().evaluate((el) => el.style.getPropertyValue('--mark'))).toContain('sp-cycle')
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${SHOTS}/feed-party-marks.png`, clip: { x: 350, y: 70, width: 1090, height: 560 } })
})

test("/write feed: national and state news, the writer's own state first", async ({ page }) => {
  const api = fakeBackend()
  const base = { description: 'd', summary: '', source_name: 'BJP', source_url: '', language: null, tags: [], embedding_ref: null, content_type: 'news', tenant_id: 3, tenant_slug: 'bjp', published_at: NOW(), created_at: NOW(), updated_at: NOW() }
  api.state.news = [
    { ...base, id: 'c1', news_id: 'c1', headline: 'Centre story', scope: 'national' },
    // Stored before levels existed: no scope, so national.
    { ...base, id: 'c2', news_id: 'c2', headline: 'Old story' },
    { ...base, id: 's1', news_id: 's1', headline: 'Lucknow story', scope: 'state', region: 'Uttar Pradesh' },
    { ...base, id: 's2', news_id: 's2', headline: 'Bhopal story', scope: 'state', region: 'Madhya Pradesh' },
  ]
  await signedIn(page, api) // the writer is from Uttar Pradesh
  await page.goto('/write')

  await expect(page.getByRole('radio', { name: /^National/ })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('Centre story')).toBeVisible()
  await expect(page.getByText('Old story')).toBeVisible()
  await expect(page.getByText('Lucknow story')).toHaveCount(0)

  await page.getByRole('radio', { name: /^State/ }).click()
  await expect(page).toHaveURL(/level=state/)
  const states = page.getByRole('combobox', { name: 'Pick a state' })
  await expect(states).toContainText('Uttar Pradesh')
  await expect(page.getByText('Lucknow story')).toBeVisible()
  await expect(page.getByText('Bhopal story')).toHaveCount(0)
  await expect(page.getByText('Centre story')).toHaveCount(0)

  await states.click()
  await page.getByRole('option', { name: /All states/ }).click()
  await expect(page.getByText('Bhopal story')).toBeVisible()
  await expect(page.getByText('Lucknow story')).toBeVisible()

  // Back from a story returns to the same level and state.
  await page.getByRole('button', { name: /Bhopal story/ }).click()
  await page.goBack()
  await expect(states).toContainText('All states')
})

test('log out from the account menu lands on the landing page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const api = fakeBackend()
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('button', { name: 'Account' }).click()
  await page.getByRole('menuitem', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page).not.toHaveURL(/login/)
  await expect(page.locator('h1')).toBeVisible() // the landing hero
  expect(await page.evaluate(() => localStorage.getItem('rssgpt.token'))).toBeNull()
})


test('loader: an API failure lifts the curtain and shows the error', async ({ page }) => {
  const api = fakeBackend()
  api.state.user = { full_name: 'Ramesh Kumar', email: 'r@example.com' }
  await setLang(page, 'en')
  await page.addInitScript(() => localStorage.setItem('rssgpt.token', 'a1'))
  await page.route('**/api/v1/**', async (route) => {
    if (route.request().method() === 'PATCH' && route.request().url().includes('/auth/me')) {
      return route.fulfill({ status: 500, contentType: 'application/json', body: '{"detail":"boom"}' })
    }
    return api.handle(route)
  })
  await page.goto('/signup?step=3')
  await pick(page, 'Level', 'Mandal')
  await page.getByRole('button', { name: 'Continue' }).click()
  await pick(page, 'State', 'Uttar Pradesh')
  await pick(page, 'City or district', 'Ayodhya')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.locator('.sb-ld')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.getByRole('alert').first()).toBeVisible()
  await expect(page).toHaveURL(/\/signup/)
})

test('loader: a hung request lifts after 30 s with a toast', async ({ page }) => {
  test.setTimeout(60_000)
  const api = fakeBackend()
  api.state.user = { full_name: 'Ramesh Kumar', email: 'r@example.com' }
  await setLang(page, 'en')
  await page.addInitScript(() => localStorage.setItem('rssgpt.token', 'a1'))
  await page.route('**/api/v1/**', async (route) => {
    if (route.request().method() === 'PATCH' && route.request().url().includes('/auth/me')) return // never answers
    return api.handle(route)
  })
  await page.goto('/signup?step=3')
  await pick(page, 'Level', 'Mandal')
  await page.getByRole('button', { name: 'Continue' }).click()
  await pick(page, 'State', 'Uttar Pradesh')
  await pick(page, 'City or district', 'Ayodhya')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.locator('.sb-ld')).toBeVisible()
  await page.waitForTimeout(1800) // steps in, last one still working
  await page.screenshot({ path: `${SHOTS}/loader-signup-working.png` })
  await expect(page.getByText('This is taking longer than usual. Please try again.')).toBeVisible({ timeout: 34_000 })
  await expect(page.locator('.sb-ld')).toHaveCount(0)
})

test('log in right after the landing page ends an old session: not held up by its late /auth/me', async ({ page }) => {
  test.setTimeout(90000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const api = fakeBackend()
  api.state.user = { party_position: 'mandal_adhyaksh', party_level: 'mandal', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Ramesh Kumar', email: 'r@example.com' }
  await setLang(page, 'en')
  // The old session's check answers late (cold backend) and its token is expired.
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    if (req.url().includes('/auth/me') && req.headers().authorization === 'Bearer oldA') {
      await new Promise((r) => setTimeout(r, 20000))
      return route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"expired"}' })
    }
    if (req.url().includes('/auth/refresh')) return route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"revoked"}' })
    return api.handle(route)
  })
  await page.goto('/signup')
  await page.evaluate(() => {
    localStorage.setItem('rssgpt.token', 'oldA')
    localStorage.setItem('rssgpt.refresh', 'oldR')
  })
  await page.goto('/')
  await closeLangPopup(page)
  // In-app navigation (no reload), straight on while the old check is still out.
  await page.evaluate(() => {
    history.pushState({}, '', '/login')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await page.waitForTimeout(800)
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Digit 1').fill('123456')
  // Before the old check answers, and the new session survives its 401.
  await expect(page).toHaveURL(/\/topics/, { timeout: 6000 })
  await page.waitForTimeout(16000)
  await expect(page).toHaveURL(/\/topics/)
  expect(await page.evaluate(() => localStorage.getItem('rssgpt.token'))).toBe('a1')
})

test('settings: the role can be changed and saved', async ({ page }) => {
  const api = fakeBackend()
  await signedIn(page, api)
  await page.goto('/settings')
  await expect(page.getByLabel('Your post', { exact: true })).toHaveAttribute('data-value', 'mandal_adhyaksh')
  await pick(page, 'Level', 'State')
  await page.getByLabel('Your post', { exact: true }).click()
  await page.getByRole('option', { name: /Media/ }).first().click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(api.state.patches.at(-1)).toMatchObject({ party_level: 'state', party_position: 'pradesh_media_prabhari' })
})

test('/write v2: stories start high on laptops, 4 columns on wide screens, first story on a phone', async ({ page }) => {
  const api = fakeBackend()
  const now = new Date().toISOString()
  api.state.news = Array.from({ length: 20 }, (_, i) => ({
    id: `s${i + 1}`, news_id: `news_s${i + 1}`, headline: `Story number ${i + 1}`, description: 'd',
    summary: `Summary of story ${i + 1}.`, source_name: 'BJP', source_url: null, published_at: now, language: null,
    tags: i % 2 ? ['Seva'] : [], embedding_ref: null, tenant_id: 3, tenant_slug: i % 3 ? 'bjp' : 'congress', content_type: 'news', created_at: now, updated_at: now,
  }))
  await signedIn(page, api)
  const firstCardTop = () => page.locator('#feed-h').locator('xpath=ancestor::section[1]//ul/li').first().evaluate((el) => el.getBoundingClientRect().top)
  for (const [w, h] of [[1440, 900], [1366, 768], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/write')
    await expect(page.getByRole('button', { name: /Story number/ }).first()).toBeVisible()
    expect(await firstCardTop(), `${w}x${h}`).toBeLessThanOrEqual(305)
    await expectNoHorizontalOverflow(page)
  }
  // Wide: four columns.
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/write')
  await expect(page.getByRole('button', { name: /Story number/ }).first()).toBeVisible()
  // The grid has 12 tracks (a day's last row stretches to fill them); a full row holds four cards.
  // The second card (beside the lead) is one ordinary column wide; offsetWidth ignores the rise animation.
  const cols = await page.locator('#feed-h').locator('xpath=ancestor::section[1]//ul').first().evaluate((el) => Math.round(el.offsetWidth / el.children[1].offsetWidth))
  expect(cols).toBe(4)
  // Arrow keys move between the categories; the heading and count follow.
  const party = page.getByRole('radio', { name: /Party narratives/ })
  await focusWhenReady(page, party)
  await party.press('ArrowDown')
  await expect(page.getByRole('radio', { name: /Opposition narratives/ })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('radio', { name: /Opposition narratives/ })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Opposition narratives' })).toBeVisible()
  // The rail greets the user by name, with their post in the party.
  // On three lines: "Welcome,", the full name (never cut after the greeting), the post.
  await expect(page.getByText('Welcome,', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(/^Ramesh/).first()).toBeVisible()
  await expect(page.getByText('Mandal Adhyaksh').first()).toBeVisible()
  // Phone: the first story is on screen without scrolling.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/write')
  await expect(page.getByRole('button', { name: /Story number/ }).first()).toBeInViewport()
  await expectNoHorizontalOverflow(page)
  // The controls are not on the page: one "Customize" button in the tab bar opens them in a sheet,
  // which shows the live count and closes with Escape.
  await expect(page.getByPlaceholder('Search narratives')).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Yesterday' })).toHaveCount(0)
  const tabbar = page.getByRole('navigation', { name: 'Primary' })
  await tabbar.getByRole('button', { name: 'Customize' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('button', { name: /Show \d+ narrative/ })).toBeVisible()
  await expect(sheet.getByPlaceholder('Search narratives')).toBeVisible()
  await expect(sheet.getByRole('radio', { name: 'Yesterday' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
})

test('phone feed: what is customized shows as a chip under the title and comes off with a tap', async ({ page }) => {
  const api = fakeBackend()
  const now = new Date().toISOString()
  api.state.news = Array.from({ length: 30 }, (_, i) => ({
    id: `s${i + 1}`, news_id: `news_s${i + 1}`, headline: `Story number ${i + 1}`, description: 'd',
    summary: `Summary of story ${i + 1}.`, source_name: 'BJP', source_url: null, published_at: now, language: null,
    tags: [], embedding_ref: null, tenant_id: 3, tenant_slug: 'bjp', content_type: 'news', created_at: now, updated_at: now,
  }))
  await setLang(page, 'en')
  await page.setViewportSize({ width: 390, height: 844 })
  await signedIn(page, api)
  await page.goto('/write')
  const tabbar = page.getByRole('navigation', { name: 'Primary' })
  await expect(page.getByRole('button', { name: /Story number/ }).first()).toBeVisible()
  const all = await page.getByRole('button', { name: /Story number/ }).count()
  expect(all).toBeGreaterThan(5)
  await tabbar.getByRole('button', { name: 'Customize' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByPlaceholder('Search narratives').fill('number 7')
  // A changed choice brings up 'Apply filters' from the bottom, in place of 'Show N'.
  await expect(sheet.getByRole('button', { name: /Show \d+ narrative/ })).toHaveCount(0)
  await sheet.getByRole('button', { name: /Apply filters · \d+ narrative/ }).click()
  await expect(sheet).toHaveCount(0)
  // The search is a removable chip, the tab bar's button is marked, and the feed is narrowed.
  const chip = page.getByRole('button', { name: /Remove .*number 7/ })
  await expect(chip).toBeVisible()
  await expect(page.getByRole('button', { name: /Story number/ })).toHaveCount(1)
  await chip.click()
  await expect(chip).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Story number/ })).toHaveCount(all)
})

test('continue as a BJP guest: everything a signed-in writer has, but settings', async ({ page }) => {
  const api = fakeBackend()
  await setLang(page, 'en')
  await page.route('**/api/v1/**', api.handle)
  const errors = watchConsole(page)

  await page.goto('/login')
  // The way to sign up is a full-width button now, not a small link.
  await expect(page.getByRole('link', { name: 'Create an account' })).toBeVisible()
  await page.getByRole('button', { name: /Continue as a BJP guest/ }).click()
  // A BJP guest goes straight to the hot issues: no neta / swayamsevak question.
  await expect(page).toHaveURL(/\/topics/)
  await page.locator('.sb-ld').waitFor({ state: 'detached', timeout: 10_000 })
  await page.goto('/write')
  await expect(page.getByRole('heading', { name: 'Party narratives' })).toBeVisible()
  // One id per browser, kept for next time.
  expect(api.state.guestBodies[0].device_id).toMatch(/^[A-Za-z0-9_-]{8,64}$/)
  const kept = await page.evaluate(() => localStorage.getItem('rssgpt.device'))
  expect(kept).toBe(api.state.guestBodies[0].device_id)
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0)

  // Writing, copying and sharing work as for an account.
  await page.getByRole('button', { name: /Write (a )?narrative/ }).first().click()
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  await page.getByRole('button', { name: 'Text narrative →', exact: true }).click()
  await expect(page.getByText('सेवा केंद्र खुला', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy narrative' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'WhatsApp', exact: true })).toBeVisible()

  // Settings is not for a guest.
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/write/)

  // The account menu switches a guest to the other side (its own guest account).
  await page.getByRole('button', { name: 'Account' }).click()
  await page.getByRole('menuitem', { name: 'Switch neta / swayamsevak' }).click()
  const dialog = page.getByRole('dialog', { name: 'How will you write?' })
  await dialog.getByRole('radio', { name: /Swayamsevak/ }).click()
  await dialog.getByRole('button', { name: 'Continue' }).click()
  await expect.poll(() => api.state.guestBodies.at(-1)?.audience).toBe('sangh')
  await expect(page.getByRole('heading', { name: /Sangh vichar/i })).toBeVisible()

  // Sign up (in the account menu) ends the guest session first.
  await page.getByRole('button', { name: 'Account' }).click()
  await page.getByRole('menuitem', { name: 'Sign up free' }).click()
  await expect(page).toHaveURL(/\/signup/)
  expect(await page.evaluate(() => localStorage.getItem('rssgpt.token'))).toBeNull()
  expect(errors).toEqual([])
})

test('after signing in: neta or swayamsevak; a swayamsevak sees the Sarsanghchalak feed', async ({ page }) => {
  const api = fakeBackend()
  api.state.user = { party_position: 'mandal_adhyaksh', party_level: 'mandal', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Ramesh Kumar', email: 'r@example.com' }
  const now = new Date().toISOString().replace('Z', '')
  api.state.sangh = [{ id: 'g1', news_id: 'g1', headline: 'Sarsanghchalak on samajik samrasta', description: 'd', summary: '', source_name: 'Vishwa Samvad Kendra', source_url: null, published_at: now, language: null, tags: [], embedding_ref: null, tenant_id: 0, tenant_slug: 'rss', content_type: 'news', created_at: now, updated_at: now }]
  await setLang(page, 'en')
  await page.route('**/api/v1/**', api.handle)

  await page.goto('/login')
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByRole('button', { name: 'Send code' }).click()
  await page.getByLabel('Digit 1').pressSequentially('123456')
  const dialog = page.getByRole('dialog', { name: 'How will you write?' })
  await expect(dialog).toBeVisible({ timeout: 15000 })
  await expect(dialog.getByRole('radio', { name: /Politician/ })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByRole('radio', { name: /Swayamsevak/ }).click()
  await dialog.getByRole('button', { name: 'Continue' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByText('Sarsanghchalak on samajik samrasta')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('rss.audience'))).toBe('sangh')

  // Back to the party news from the feed, through the same pop-up.
  await page.getByRole('button', { name: 'Switch neta / swayamsevak' }).click()
  await dialog.getByRole('radio', { name: /Politician/ }).click()
  await dialog.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('radio', { name: /Party narratives/ })).toBeVisible()

  // Not asked again on a reload: only after a sign-in.
  await page.reload()
  await expect(page.getByRole('radio', { name: /Party narratives/ })).toBeVisible()
  await expect(dialog).toHaveCount(0)
})

test('sangh feed: the last 3 months shuffle anew each visit, older stories never get ahead, 13 to a page', async ({ page }) => {
  const api = fakeBackend()
  const day = 24 * 3600 * 1000
  const at = (daysAgo) => new Date(Date.now() - daysAgo * day).toISOString().replace('Z', '')
  const row = (id, headline, daysAgo) => ({ id, news_id: id, headline, description: 'd', summary: '', source_name: '', source_url: null, published_at: at(daysAgo), language: null, tags: [], embedding_ref: null, tenant_id: 0, tenant_slug: 'rss', content_type: 'news', created_at: at(daysAgo), updated_at: at(daysAgo) })
  // 20 stories from the last 3 months, and the 20 newest of the older ones (4+ months).
  api.state.sangh = [
    ...Array.from({ length: 20 }, (_, i) => row(`r${i}`, `Recent ${i}`, 2 + i * 3)),
    ...Array.from({ length: 20 }, (_, i) => row(`o${i}`, `Older ${i}`, 120 + i * 5)),
  ]
  await page.addInitScript(() => localStorage.setItem('rss.audience', 'sangh'))
  await signedIn(page, api)
  await page.setViewportSize({ width: 1440, height: 900 })
  const firstPage = async () => {
    await expect(page.locator('ul.grid li.feed-card')).toHaveCount(13)
    return page.locator('ul.grid li.feed-card .feed-hl').allTextContents()
  }
  await page.goto('/write')
  const a = await firstPage()
  expect(a.every((h) => h.startsWith('Recent'))).toBe(true)
  // A new visit: another order of the same recent stories (20 of them: 13 on a page).
  await page.evaluate(() => sessionStorage.clear())
  await page.reload()
  const b = await firstPage()
  expect(b.every((h) => h.startsWith('Recent'))).toBe(true)
  expect(b).not.toEqual(a)
  // On a phone the count and the switch button share one line, under the title.
  await page.setViewportSize({ width: 360, height: 800 })
  const count = page.getByText('40 narratives')
  const switchBtn = page.getByRole('button', { name: 'Switch neta / swayamsevak' })
  await expect(count).toBeVisible()
  await page.evaluate(() => document.fonts.ready) // the real font is wider than the stand-in
  const [cb, sb] = [await count.boundingBox(), await switchBtn.boundingBox()]
  expect(Math.abs((cb.y + cb.height / 2) - (sb.y + sb.height / 2))).toBeLessThan(8)
  expect(sb.x).toBeGreaterThan(cb.x + cb.width)
  expect(sb.x + sb.width).toBeLessThanOrEqual(360)
  await page.setViewportSize({ width: 1440, height: 900 })
  // Page 2: the last 7 recent stories, then the older ones, newest first.
  await page.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Page 2' }).click()
  const second = await page.locator('ul.grid li.feed-card .feed-hl').allTextContents()
  expect(second.slice(0, 7).every((h) => h.startsWith('Recent'))).toBe(true)
  expect(second.slice(7)).toEqual(['Older 0', 'Older 1', 'Older 2', 'Older 3', 'Older 4', 'Older 5'])
})

for (const [width, height] of [[360, 640], [390, 844]]) {
  test(`phone ${width}x${height}: the "How will you write?" pop-up fits one screen, nothing to scroll`, async ({ page }) => {
    const api = fakeBackend()
    api.state.user = { party_position: 'mandal_adhyaksh', party_level: 'mandal', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Ramesh Kumar', email: 'r@example.com' }
    await setLang(page, 'en')
    await page.setViewportSize({ width, height })
    await page.route('**/api/v1/**', api.handle)
    await page.goto('/login')
    await page.getByLabel('Mobile number').fill('9876543210')
    await page.getByRole('button', { name: 'Send code' }).click()
    await page.getByLabel('Digit 1').pressSequentially('123456')
    const dialog = page.getByRole('dialog', { name: 'How will you write?' })
    await expect(dialog).toBeVisible({ timeout: 15000 })
    // Settled (it eases in), then: the whole card inside the window, and no inner scrolling.
    await expect.poll(async () => {
      const box = await dialog.boundingBox()
      const inner = await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)
      const go = await dialog.getByRole('button', { name: 'Continue' }).boundingBox()
      return box.y >= 0 && box.y + box.height <= height && go.y + go.height <= height && inner <= 1
        ? 'fits'
        : `dialog ${Math.round(box.y)}..${Math.round(box.y + box.height)} of ${height}, continue ends ${Math.round(go.y + go.height)}, scroll +${inner}`
    }, { timeout: 8000 }).toBe('fits')
    await expect(dialog.getByRole('radio', { name: /Politician/ })).toBeInViewport({ ratio: 1 })
    await expect(dialog.getByRole('radio', { name: /Swayamsevak/ })).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: `${SHOTS}/audience-popup-${width}.png` })
  })
}

test('image card: 4:5, scrolled to when it opens, downloaded at 1080', async ({ page }) => {
  // Drawing the 8K file takes a while on CI's runners.
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 800 })
  const api = fakeBackend()
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('button', { name: /राम मंदिर परिसर/ }).click()
  const events = []
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/track/image')) events.push(r.postDataJSON()) })
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  const preview = page.getByLabel('The narrative as an image')
  await expect(preview).toBeVisible()
  // Wait for the page to scroll to the card: its top just under the header.
  const fits = async (ratio) => {
    // Its top just under the header, or as near as the page can scroll: a page too short
    // below the card cannot bring its top any higher.
    await expect.poll(async () => {
      const box = await preview.boundingBox()
      if (!box) return 'no box'
      const atEnd = await page.evaluate(() => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2)
      const placed = box.y >= 0 && (box.y < 120 || atEnd)
      const shaped = Math.abs(box.height / box.width - ratio) < 0.02
      return placed && shaped ? 'ok' : `y=${Math.round(box.y)} ratio=${(box.height / box.width).toFixed(3)} atEnd=${atEnd}`
    }, { timeout: 15_000 }).toBe('ok')
  }
  await fits(1.25)
  await page.screenshot({ path: `${SHOTS}/image-portrait.png` })
  // The BJP's post goes out as two images, the card and one slide of its words (Shri Ram Mandir behind them): no switch.
  await expect(page.getByRole('radio', { name: 'Headline + details' })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: '1 image' })).toHaveCount(0)
  await expect(page.getByRole('img', { name: /Slide 2/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /Slide 3/ })).toHaveCount(0)
  // Instagram's size only (no 8K choice), both in one zip.
  await expect(page.getByRole('radio', { name: '8K (large)' })).toHaveCount(0)
  const dl = page.waitForEvent('download', { timeout: 60000 })
  await page.getByRole('button', { name: 'Download all 2 images (zip)' }).click()
  expect((await dl).suggestedFilename()).toMatch(/-insta\.zip$/)
  // A round button on the poster saves the image in view; a tap on the poster hides it and a tap again brings it back.
  const dlOne = page.waitForEvent('download', { timeout: 30000 })
  await page.getByRole('button', { name: 'Download this image' }).first().click()
  expect((await dlOne).suggestedFilename()).toMatch(/-insta\.jpg$/)
  // The card is sent as small JPEG previews when it opens, once it is drawn (the card and its slide); saving sends none.
  await expect.poll(() => events.filter((e) => e.action === 'open').length).toBe(1)
  const opened = events.find((e) => e.action === 'open')
  expect(opened.images).toHaveLength(2)
  for (const img of opened.images) expect(img.startsWith('/9j/')).toBe(true)
  expect(events.filter((e) => e.action === 'download').every((e) => !e.images?.length)).toBe(true)
  const posterBtn = page.locator('button[aria-label="Download this image"]').first()
  await preview.click({ position: { x: 40, y: 40 } })
  await expect(posterBtn).toHaveCSS('opacity', '0')
  await preview.click({ position: { x: 40, y: 40 } })
  await expect(posterBtn).toHaveCSS('opacity', '1')
  // Several images go out as one zip (one click starts one download): two files, both inside.
  const zip = await page.evaluate(async () => {
    const { zipFiles } = await import('/src/utils/zipFiles.js')
    const z = await zipFiles([new File(['aa'], 'a.jpg'), new File(['bbb'], 'b.jpg')], 'x.zip')
    const b = new Uint8Array(await z.arrayBuffer())
    const dv = new DataView(b.buffer)
    const end = b.length - 22
    return { sig: dv.getUint32(0, true), entries: dv.getUint16(end + 10, true), type: z.type }
  })
  expect(zip).toEqual({ sig: 0x04034b50, entries: 2, type: 'application/zip' })
  // Top left, 'Back' leaves the image for the story page (the story and the write button, the draft set aside).
  await expect(page.getByRole('button', { name: '← Back', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '← Back', exact: true }).click()
  await expect(preview).toHaveCount(0)
  await expect(page).toHaveURL(/[?&]story=/)
  await expect(page.getByRole('button', { name: /Generate the narrative/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: '← All narratives' })).toBeVisible()
})

test('image card: the rally poster layout, one leader large and four in square tiles, kept for next time', async ({ page }) => {
  // Drawing the 8K file takes a while on CI's runners.
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const api = fakeBackend()
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('button', { name: /राम मंदिर परिसर/ }).click()
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  const preview = page.getByLabel('The narrative as an image')
  await expect(preview).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Leaders in circles' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('radio', { name: 'Rally poster' }).click()
  await expect(page.getByRole('radio', { name: 'Rally poster' })).toHaveAttribute('aria-checked', 'true')
  // One large leader, not two circles.
  await expect(page.getByText('The leader in the large photo, right')).toBeVisible()
  await expect(page.getByText('Leaders in the square photos on top (0 to 4)')).toBeVisible()
  // One look only: no dark / light switch; back on the circles, it returns.
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Download all 2 images (zip)' })).toBeEnabled({ timeout: 15_000 })
  await preview.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${SHOTS}/image-banner.png` })
  const dl = page.waitForEvent('download', { timeout: 60000 })
  await page.getByRole('button', { name: 'Download all 2 images (zip)' }).click()
  expect((await dl).suggestedFilename()).toMatch(/-insta\.zip$/)
  // Kept on this device.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rssgpt.bjpCard')).template)).toBe('banner')
  await page.getByRole('radio', { name: 'Leaders in circles' }).click()
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeVisible()
})

test('image card: a story about the opposition has its own card, no layout or look to pick', async ({ page }) => {
  // Drawing the card takes a while on CI's runners.
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const api = fakeBackend()
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('radio', { name: /Opposition narratives/ }).click()
  await page.getByRole('button', { name: /कांग्रेस का केंद्र पर हमला/ }).click()
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  const preview = page.getByLabel('The narrative as an image')
  await expect(preview).toBeVisible()
  // The Congress's: blue, its hand crossed out; the writer's layout choice for the party's news is not offered.
  await expect(page.getByText('Card for a story about the opposition')).toBeVisible()
  await expect(page.getByText(/so the card is blue/)).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Rally poster' })).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Download all 2 images (zip)' })).toBeEnabled({ timeout: 15_000 })
  await preview.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${SHOTS}/image-opposition.png` })
  expect(await page.evaluate(() => localStorage.getItem('rssgpt.bjpCard'))).toBeNull()
})

test('a BJP post of two pages: the couplet and the hook on the card, the title and four pointers on the slide', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const api = fakeBackend()
  api.state.topicParts = {
    parts: {
      couplet: 'सेवा सौ साल\nराष्ट्र खुशहाल',
      hook: 'सौ वर्षों की साधना, आज देश की ताकत।',
      hashtags: ['#शताब्दी_वर्ष', '#RSS100', '#राष्ट्र_प्रथम'],
      pages: {
        title: 'सेवा का शताब्दी वर्ष',
        pointers: ['सौ वर्ष, निरंतर सेवा।', 'हर आपदा में सबसे आगे।', 'समाज को जोड़ने वाली शाखाएँ।', 'राष्ट्र पहले, सदा पहले।'],
        conclusion: ['मोदी जी का नेतृत्व, सौ वर्षों की सेवा को राष्ट्र निर्माण की दिशा देता है और हर स्वयंसेवक को प्रेरणा देता है।', 'विकसित भारत का संकल्प।'],
      },
      card: { kicker: '', sub: 'सौ वर्षों की साधना, आज देश की ताकत।', hook: 'सौ वर्षों की साधना, आज देश की ताकत।', chips: [], highlight: '' },
      suggested_hashtags: ['#शताब्दी_वर्ष'],
    },
    text: 'सेवा सौ साल\nराष्ट्र खुशहाल\n\nसौ वर्षों की साधना, आज देश की ताकत।\n\nसेवा का शताब्दी वर्ष\n• सौ वर्ष, निरंतर सेवा।\n• हर आपदा में सबसे आगे।\n• समाज को जोड़ने वाली शाखाएँ।\n• राष्ट्र पहले, सदा पहले।\n\nमोदी जी का नेतृत्व, सौ वर्षों की सेवा को राष्ट्र निर्माण की दिशा देता है और हर स्वयंसेवक को प्रेरणा देता है।\nविकसित भारत का संकल्प।\n\n#शताब्दी_वर्ष #RSS100 #राष्ट्र_प्रथम',
  }
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('button', { name: /राम मंदिर परिसर में नए सेवा केंद्र/ }).click()
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  await page.getByRole('button', { name: 'Text narrative →', exact: true }).click()
  // The post's words, with no labels: the pointers are there, and the hashtags are editable.
  await expect(page.getByText('हर आपदा में सबसे आगे।').first()).toBeVisible()
  await expect(page.getByText('सेवा का शताब्दी वर्ष').first()).toBeVisible()
  // X takes 280: it opens with page 1 whole (the couplet, the hook, the hashtags), not a cut pointer.
  const [popup] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('button', { name: /^X$/ }).first().click(),
  ])
  const sent = decodeURIComponent(new URL(popup.url()).searchParams.get('text') || '')
  expect(sent).toBe('सेवा सौ साल\nराष्ट्र खुशहाल\n\nसौ वर्षों की साधना, आज देश की ताकत।\n\n#शताब्दी_वर्ष #RSS100 #राष्ट्र_प्रथम')
  await popup.close()
  await toImage(page)
  await expect(page.getByLabel('The narrative as an image')).toBeVisible()
  // Two images: page 1 (the card) and page 2 (the slide).
  await expect(page.getByRole('button', { name: 'Download all 2 images (zip)' })).toBeEnabled({ timeout: 15_000 })
  // The card and the slide sit side by side: named buttons say which is which and move between them.
  const headlineTab = page.getByRole('tab', { name: 'Headline' })
  const detailTab = page.getByRole('tab', { name: 'Vistar se' })
  await expect(headlineTab).toHaveAttribute('aria-selected', 'true')
  await detailTab.click()
  await expect(detailTab).toHaveAttribute('aria-selected', 'true')
  await expect(headlineTab).toHaveAttribute('aria-selected', 'false')
  await headlineTab.click()
  await expect(headlineTab).toHaveAttribute('aria-selected', 'true')
  // Beside them, a fresh post on the same story (the server lets a story be written again), which opens as its image again.
  api.state.unlimited = true
  await page.getByRole('button', { name: 'Regenerate narrative' }).click()
  await expect.poll(() => api.state.posts.length).toBe(2)
  await expect(page.getByRole('button', { name: 'Download all 2 images (zip)' })).toBeEnabled({ timeout: 15_000 })
  // On a phone the same row, still one image wide.
  await page.setViewportSize({ width: 390, height: 800 })
  // The post's words on a phone: tight type and gaps, so a two-page post does not need endless scrolling.
  await page.getByRole('button', { name: 'Text narrative →', exact: true }).click()
  await expect(page.getByText('हर आपदा में सबसे आगे।').first()).toBeVisible()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${SHOTS}/post-text-phone.png` })
  await toImage(page)
  await expect(page.getByRole('group', { name: 'The card and its slides' })).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${SHOTS}/carousel-phone.png` })
})

test('the rail greets on three lines, the whole name on its own, the badge as tall as the three', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const api = fakeBackend()
  await signedIn(page, api)
  // After signedIn, which sets its own user.
  api.state.user = { party_position: 'rashtriya_pravakta', party_level: 'national', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Vikram Aryavardhan Singh', email: 'v@example.com' }
  await page.goto('/write')
  const lines = page.locator('aside span[aria-hidden="true"]', { hasText: /^V$/ }).locator('xpath=following-sibling::span[1]/span')
  await expect(lines).toHaveCount(3)
  await expect(lines.nth(0)).toHaveText('Welcome,')
  await expect(lines.nth(1)).toHaveText('Vikram Aryavardhan Singh')
  // Not cut: the name's own line shows all of it.
  expect(await lines.nth(1).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  const badge = await page.locator('aside span[aria-hidden="true"]', { hasText: /^V$/ }).boundingBox()
  const block = await lines.first().locator('xpath=..').boundingBox()
  expect(Math.abs(badge.height - block.height)).toBeLessThanOrEqual(3)
  await page.locator('aside').first().screenshot({ path: `${SHOTS}/rail-greeting.png` })
  // Phone: the same three lines in the compact greeting.
  await page.setViewportSize({ width: 390, height: 800 })
  await page.reload()
  const phone = page.locator('section[aria-labelledby="feed-h"] .write-rail').first()
  await expect(phone.getByText('Vikram Aryavardhan Singh')).toBeVisible()
  await phone.screenshot({ path: `${SHOTS}/rail-greeting-phone.png` })
})

test('image card: the stage poster, five leaders set and up to four more the writer adds, no leader in front, one look', async ({ page }) => {
  // Drawing the 8K file takes a while on CI's runners.
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const api = fakeBackend()
  await signedIn(page, api)
  await page.goto('/write')
  await page.getByRole('button', { name: /राम मंदिर परिसर/ }).click()
  await page.getByRole('button', { name: 'Generate the narrative' }).first().click()
  const preview = page.getByLabel('The narrative as an image')
  await expect(preview).toBeVisible()
  await page.getByRole('radio', { name: 'Stage poster' }).click()
  await expect(page.getByText('Add more leaders (0 to 4)')).toBeVisible()
  await expect(page.getByText(/Main leaders/)).toHaveCount(0)
  await expect(page.getByRole('radio', { name: 'Dark' })).toHaveCount(0)
  await expect(page.getByText(/Narendra Modi in the middle, with Yogi Adityanath, Amit Shah, Rajnath Singh, Nitin Gadkari, always/)).toBeVisible()
  // Of the default three, Yogi ji and Rajnath ji are set on this card: Atal ji is the writer's one.
  await expect(page.getByText('1/4')).toBeVisible()
  await page.getByRole('combobox', { name: '+ Add a leader' }).click()
  await expect(page.getByRole('option', { name: 'Amit Shah' })).toHaveCount(0)
  await page.getByRole('option', { name: 'J. P. Nadda' }).click()
  for (const name of ['Shivraj Singh Chouhan', 'Jyotiraditya Scindia']) {
    await page.getByRole('combobox', { name: '+ Add a leader' }).click()
    await page.getByRole('option', { name }).click()
  }
  await expect(page.getByText('4/4')).toBeVisible()
  await expect(page.getByText('4 leaders added')).toBeVisible()
  // A list saved with the set leaders in it (as before they were set) still leaves the writer four.
  await page.evaluate(() => localStorage.setItem('rssgpt.bjpCard', JSON.stringify({ template: 'stage', front: ['modi', 'shah'], team: ['yogi', 'shah', 'rajnath', 'gadkari'] })))
  await page.reload()
  await toImage(page)
  await expect(page.getByText('0/4')).toBeVisible()
  await page.getByRole('combobox', { name: '+ Add a leader' }).click()
  await page.getByRole('option', { name: 'J. P. Nadda' }).click()
  await expect(page.getByText('1/4')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download all 2 images (zip)' })).toBeEnabled({ timeout: 15_000 })
  await preview.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${SHOTS}/image-stage.png` })
  const dl = page.waitForEvent('download', { timeout: 60000 })
  await page.getByRole('button', { name: 'Download all 2 images (zip)' }).click()
  expect((await dl).suggestedFilename()).toMatch(/-insta\.zip$/)
  // Back on the circles, the writer's own leaders are kept.
  await page.getByRole('radio', { name: 'Leaders in circles' }).click()
  await expect(page.getByText('1/4')).toBeVisible()
})

test('/write feed: a day with fewer stories than a row stretches them, so no row of two or more ends in a hole', async ({ page }) => {
  const api = fakeBackend()
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString()
  const counts = [4, 2, 1, 5]
  let k = 0
  api.state.news = counts.flatMap((c, d) => Array.from({ length: c }, () => {
    k += 1
    const at = day(d)
    return { id: `s${k}`, news_id: `news_s${k}`, headline: `Story number ${k}`, description: 'd', summary: 's', source_name: 'BJP', source_url: null,
      published_at: at, language: null, tags: [], embedding_ref: null, tenant_id: 3, tenant_slug: 'bjp', content_type: 'news', created_at: at, updated_at: at }
  }))
  // How many of the 12 fill page 1: the top story and whole rows of three, two and four across.
  for (const [width, shown] of [[1440, 10], [1100, 11], [1800, 12]]) {
    await page.setViewportSize({ width, height: 1000 })
    await signedIn(page, api)
    await page.goto('/write')
    await expect(page.getByRole('button', { name: /Story number/ })).toHaveCount(shown)
    await page.waitForTimeout(900)
    const gaps = await page.evaluate(() => [...document.querySelectorAll('ul.grid-cols-12')].map((ul) => {
      const right = ul.getBoundingClientRect().right
      const rows = new Map()
      for (const li of ul.children) {
        const r = li.getBoundingClientRect()
        rows.set(Math.round(r.top), [...(rows.get(Math.round(r.top)) || []), r.right])
      }
      // A story alone on its row keeps its normal width.
      return [...rows.values()].filter((r) => r.length > 1).map((r) => Math.round(right - Math.max(...r)))
    }))
    expect(gaps.length, `${width}px: one grid a day`).toBe(4)
    for (const g of gaps) for (const hole of g) expect(hole, `${width}px: a row ends ${hole}px short`).toBeLessThan(2)
    if (width === 1440) await page.screenshot({ path: process.env.SHOT || 'e2e/screenshots/feed-rows.png', fullPage: true })
  }
})

for (const [width, height] of [[360, 568], [360, 664], [390, 740], [390, 844]]) {
  test(`phone ${width}x${height}: the image options sit in tabs`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    const api = fakeBackend()
    await signedIn(page, api)
    api.state.user = { party_position: 'karyakarta', party_level: 'booth', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Ramesh Kumar', email: 'r@example.com' }
    await page.goto('/write')
    await page.getByRole('button', { name: /राम मंदिर परिसर/ }).first().click()
    await page.locator('.app-sticky-write').getByRole('button', { name: 'Generate the narrative' }).click()
    await expect(page.getByLabel('The narrative as an image')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Photo & name' })).toHaveAttribute('aria-selected', 'true')
    await page.waitForTimeout(1200)
    // The photo, dark / light and the name are one tab.
    await page.getByRole('tablist', { name: 'Image options' }).scrollIntoViewIfNeeded()
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeVisible()
    await expect(page.getByLabel('Name', { exact: true })).toBeVisible()
    // The tabs fill the row: the last one ends where the row does.
    const row = await page.getByRole('tablist', { name: 'Image options' }).boundingBox()
    const lastTab = await page.getByRole('tab', { name: 'Share' }).boundingBox()
    expect(row.x + row.width - (lastTab.x + lastTab.width)).toBeLessThan(12)
    // Each tab swaps the choices; the share buttons live in their own tab.
    await expect(page.getByRole('button', { name: 'WhatsApp' })).toHaveCount(0)
    for (const name of ['Layout', 'Leaders', 'Share']) {
      await page.getByRole('tab', { name }).click()
      await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true')
      await page.screenshot({ path: `${SHOTS}/image-tabs-${width}x${height}-${name.toLowerCase()}.png` })
    }
    await expect(page.getByRole('button', { name: 'WhatsApp' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
  })
}

test('a written narrative opens as its image first; the text is one button away and back', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  const api = fakeBackend()
  await signedIn(page, api)
  api.state.user = { party_position: 'karyakarta', party_level: 'booth', state: 'Uttar Pradesh', city: 'Ayodhya', full_name: 'Ramesh Kumar', email: 'r@example.com' }
  await page.goto('/write')
  await page.getByRole('button', { name: /राम मंदिर परिसर/ }).first().click()
  await page.locator('.app-sticky-write').getByRole('button', { name: 'Generate the narrative' }).click()
  // The image, not the words.
  await expect(page.getByLabel('The narrative as an image')).toBeVisible()
  await expect(page.getByText('सेवा केंद्र खुला', { exact: false })).toHaveCount(0)
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Text narrative →', exact: true }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${SHOTS}/image-first-phone.png` })
  // The words, one button away.
  await page.getByRole('button', { name: 'Text narrative →', exact: true }).click()
  await expect(page.getByText('सेवा केंद्र खुला', { exact: false })).toBeVisible()
  await expect(page.getByLabel('The narrative as an image')).toHaveCount(0)
  // Turning a tablet swaps the phone and desktop layouts: the words stay the words, and the image stays the image.
  const wide = async (w) => {
    await page.setViewportSize({ width: w, height: 844 })
    await expect(page.getByRole('heading', { name: 'What next' })).toHaveCount(w >= 1024 ? 1 : 0)
  }
  await wide(1100)
  await expect(page.getByText('सेवा केंद्र खुला', { exact: false }).first()).toBeVisible()
  await expect(page.getByLabel('The narrative as an image')).toHaveCount(0)
  await wide(390)
  // And back to the image.
  await toImage(page)
  await expect(page.getByLabel('The narrative as an image')).toBeVisible()
  await wide(1100)
  await expect(page.getByLabel('The narrative as an image')).toBeVisible()
})

test('phone feed: the State chip and Clear both go back to the national feed', async ({ page }) => {
  const api = fakeBackend()
  const now = new Date().toISOString()
  api.state.news = Array.from({ length: 12 }, (_, i) => ({
    id: `s${i + 1}`, news_id: `news_s${i + 1}`, headline: `Story number ${i + 1}`, description: 'd',
    summary: `Summary of story ${i + 1}.`, source_name: 'BJP', source_url: null, published_at: now, language: null,
    tags: [], embedding_ref: null, tenant_id: 3, tenant_slug: 'bjp', content_type: 'news', created_at: now, updated_at: now,
    scope: i % 2 ? 'state' : 'national', region: i % 2 ? 'Uttar Pradesh' : null,
  }))
  await setLang(page, 'en')
  await page.setViewportSize({ width: 390, height: 844 })
  await signedIn(page, api)
  for (const how of ['chip', 'clear']) {
    await page.goto('/write?level=state')
    const chip = page.getByRole('button', { name: /^Remove / })
    await expect(chip.first()).toBeVisible()
    if (how === 'chip') await chip.first().click()
    else await page.getByRole('button', { name: /^Clear/ }).first().click()
    await expect(page).not.toHaveURL(/level=state/)
    await expect(chip).toHaveCount(0)
  }
})
