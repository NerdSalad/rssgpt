// Draws the Scheduler's cards with the app's own canvas code, headless: it starts the frontend's dev
// server on a spare port, draws every item of the job in one browser, and stops it.
//
//   node backend/scripts/render_schedule_cards.mjs <job.json>
//
// job.json: { out, items: [{ name, headline, kicker, look, template, against, author, role, morchaPost, photo (data: URL),
//             slide (bool), slideBody, scale }] }
// Writes <out>/<name>-card.jpg and, for an item with `slide`, <out>/<name>-slide.jpg (4:5, 1080 x 1350).
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND = path.resolve(HERE, '../../frontend')
const PORT = Number(process.env.SCHEDULER_RENDER_PORT || 5198)
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const { chromium } = await import(new URL(`file:///${FRONTEND.replace(/\\/g, '/')}/node_modules/@playwright/test/index.mjs`))

const vite = spawn(process.execPath, [path.join(FRONTEND, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: FRONTEND, stdio: 'ignore' })
const stop = () => { try { vite.kill() } catch { /* already gone */ } }
process.on('exit', stop)

async function up() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/contact`)).ok) return } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('the frontend dev server did not start')
}

try {
  await up()
  fs.mkdirSync(job.out, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  page.on('pageerror', (e) => console.error('PAGEERROR', e.message))
  await page.goto(`http://localhost:${PORT}/contact`)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500)
  let done = 0
  for (const item of job.items) {
    try {
      const r = await page.evaluate(async (item) => {
        const m = await import('/src/utils/postImage.js')
        const d = await import('/src/utils/detailImage.js')
        const pr = await import('/src/data/partyRoles.js')
        const bl = await import('/src/data/bjpLeaders.js')
        // A profile post is an id (rashtriya_pravakta); the card shows its Hindi name. Typed text stays as it is.
        const role = pr.findRole(item.role) ? pr.roleLabel(item.role, 'hi', item.morchaPost) : item.role || ''
        const scale = item.scale || 1
        const opposition = item.template === 'attack'
        const base = {
          party: 'bjp', look: item.look || 'dark', author: item.author || '', role, format: 'portrait', scale,
          hashtags: [], card: { kicker: item.kicker || '' },
        }
        const card = document.createElement('canvas')
        // The app's current card: the template with its leaders and look (bjpCardOptions), as the preview draws it.
        const tpl = opposition ? { template: 'attack', look: 'light', against: item.against || 'congress' } : bl.bjpCardOptions(item.template || 'classic', item.look || 'dark')
        await m.drawPostImage(card, { ...base, headline: item.headline, body: '', photo: item.photo || '', ...tpl })
        const a = card.toDataURL('image/jpeg', 0.92)
        card.width = 0; card.height = 0
        let b = ''
        if (item.slide && item.slideBody) {
          const slide = document.createElement('canvas')
          await d.drawDetailPage(slide, { ...base, headline: item.headline, body: item.slideBody, maxPages: 1, against: opposition ? item.against : '' }, 0)
          b = slide.toDataURL('image/jpeg', 0.92)
        }
        return { a, b }
      }, item)
      fs.writeFileSync(path.join(job.out, `${item.name}-card.jpg`), Buffer.from(r.a.split(',')[1], 'base64'))
      if (r.b) fs.writeFileSync(path.join(job.out, `${item.name}-slide.jpg`), Buffer.from(r.b.split(',')[1], 'base64'))
      done += 1
    } catch (e) {
      console.error(`FAILED ${item.name}: ${e.message}`)
    }
  }
  await browser.close()
  console.log(`rendered ${done}/${job.items.length}`)
} finally {
  stop()
}
