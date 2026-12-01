import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const chrome = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find(existsSync)
let puppeteer
try { puppeteer = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')('puppeteer-core') } catch { puppeteer = createRequire(import.meta.url)('puppeteer-core') }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const server = createServer((q, r) => { try { const f = join(ROOT, 'prototypes/v0.1', q.url.split('?')[0].replace(/^\/$/, '/index.html')); r.setHeader('content-type', (mime[extname(f)] || 'text/plain') + '; charset=utf-8'); r.end(readFileSync(f)) } catch { r.statusCode = 404; r.end() } })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] })
const page = await browser.newPage()
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await page.setViewport({ width: 1360, height: 1000, deviceScaleFactor: 1 })
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`)
const out = join(ROOT, 'docs/screenshots'); mkdirSync(out, { recursive: true })
const click = (s) => page.evaluate((s) => document.querySelector(s).click(), s)
const shot = (n) => page.screenshot({ path: join(out, n), fullPage: true })
await click('[data-page="rescue"]'); await click('[data-v02-path="p3"]'); await shot('v0.2-01-paths.png')
await click('[data-sub="hospitals"]'); await click('[data-v02-fav^="p2|p2-1"]'); await shot('v0.2-02-hospitals.png')
await click('[data-page="score"]'); await click('[data-v02-act="voice"]'); await click('[data-v02-act="save-score"]'); await shot('v0.2-03-score.png')
await click('#btn-handoff'); await shot('v0.2-04-handoff.png')
await page.evaluate(() => document.getElementById('dialog').close())
await click('[data-page="dashboard"]'); await shot('v0.2-05-dashboard-topbar.png')
const info = await page.evaluate(() => ({ rank1: document.body.innerText.includes('首选送医'), badge: document.getElementById('score-live-badge')?.textContent }))
await click('[data-page="rescue"]'); await click('[data-sub="hospitals"]')
const gate = await page.evaluate(() => { const b = document.querySelector('[data-v02-fav^="p3|p3-2"]'); b.click(); return document.getElementById('toast').textContent })
console.log(JSON.stringify({ errs, info, gate }))
await browser.close(); server.close()
