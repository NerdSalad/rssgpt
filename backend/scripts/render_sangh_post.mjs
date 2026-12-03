// Draws a Sangh post's two images (the headline card and the "विस्तार से" slide) with the app's own
// canvas code, headless: it starts the frontend's dev server on a spare port, draws, and stops it.
//
//   node backend/scripts/render_sangh_post.mjs <job.json>
//
// job.json: { out, name, couplet, body, kicker, template ('ram'|'classic'), author, role, photo (a file path),
//             sizes: [['hd', 1], ['8k', 7.111]] }
// Writes <out>/<name>-card-<size>.jpg and <out>/<name>-vistar-se-<size>.jpg.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND = path.resolve(HERE, '../../frontend')
const PORT = 5199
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
  const photo = job.photo ? `data:image/png;base64,${fs.readFileSync(job.photo).toString('base64')}` : ''
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  page.on('pageerror', (e) => console.error('PAGEERROR', e.message))
  await page.goto(`http://localhost:${PORT}/contact`)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500)
  for (const [label, scale] of job.sizes || [['hd', 1]]) {
    const r = await page.evaluate(async ({ job, photo, scale }) => {
      const m = await import('/src/utils/postImage.js')
      const d = await import('/src/utils/detailImage.js')
      const base = { party: 'sangh', look: 'light', author: job.author, role: job.role, format: 'portrait', scale, hashtags: [] }
      const card = document.createElement('canvas')
      await m.drawPostImage(card, { ...base, headline: job.couplet, body: '', card: { kicker: job.kicker }, photo, template: job.template })
      const a = card.toDataURL('image/jpeg', scale > 1 ? 0.95 : 0.92)
      card.width = 0; card.height = 0
      const slide = document.createElement('canvas')
      await d.drawDetailPage(slide, { ...base, headline: job.couplet.replace('\n', ' '), body: job.body, card: { kicker: job.kicker }, maxPages: 1 }, 0)
      const b = slide.toDataURL('image/jpeg', scale > 1 ? 0.95 : 0.92)
      return { a, b }
    }, { job, photo, scale })
    fs.writeFileSync(path.join(job.out, `${job.name}-card-${label}.jpg`), Buffer.from(r.a.split(',')[1], 'base64'))
    fs.writeFileSync(path.join(job.out, `${job.name}-vistar-se-${label}.jpg`), Buffer.from(r.b.split(',')[1], 'base64'))
  }
  await browser.close()
  console.log('rendered')
} finally {
  stop()
}
