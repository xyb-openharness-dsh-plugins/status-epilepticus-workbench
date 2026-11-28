#!/usr/bin/env node
/**
 * capture-shots.mjs — 生成小定惊宝 SeizurePal 高清真实渲染截图
 * 输出目录：docs/screenshots/*.png（供视觉肉眼验收与交付复核）
 */
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, mkdirSync, copyFileSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT || 0)
const OUT_DIR = join(ROOT, 'docs', 'screenshots')
const SHOTS_DIR = join(ROOT, 'docs', 'shots')
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
}

const server = createServer(async (req, rsp) => {
  const path = decodeURIComponent((req.url || '/').split('?')[0])
  if (path === '/favicon.ico') { rsp.writeHead(204).end(); return }
  const file = join(ROOT, normalize(path).replace(/^([/\\])+/, ''))
  try {
    const b = await readFile(file)
    rsp.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }).end(b)
  } catch {
    console.log('404 for path:', path, 'resolved file:', file)
    rsp.writeHead(404).end()
  }
})

const chrome = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean).find(existsSync)

let puppeteer
try {
  puppeteer = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')('puppeteer-core')
} catch {
  puppeteer = createRequire(import.meta.url)('puppeteer-core')
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r))
const actualPort = server.address().port
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
const consoleErrors = []
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
page.on('pageerror', (err) => consoleErrors.push(String(err)))
await page.setViewport({ width: 1280, height: 880, deviceScaleFactor: 2 })
const base = `http://127.0.0.1:${actualPort}/prototypes/v0.1/index.html`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync(OUT_DIR, { recursive: true })
mkdirSync(SHOTS_DIR, { recursive: true })

const shot = async (name) => {
  const outPath = join(OUT_DIR, name)
  await page.screenshot({ path: outPath })
  copyFileSync(outPath, join(SHOTS_DIR, name))
  console.log('saved docs/screenshots/' + name)
}

try {
  await page.goto(base, { waitUntil: 'networkidle0' })
  await page.waitForSelector('.brand-name')
  await sleep(400)

  // 01: 看板总览（赵建国 · 62 岁脑胶质瘤术后伴局灶惊厥 · 红旗警示与 ASM 监测）
  await shot('01-overview.png')

  // 02: 4 组 8 项指标 3D 翻转卡（发作持续时长、每周频次、谷浓度、电解质、ALT、PLT）
  await page.evaluate(() => {
    window.SEIZURE_APP.state.page = 'metrics'
    window.SEIZURE_APP.state.sub.metrics = 'cards'
    window.SEIZURE_APP.render()
    document.querySelector('.flip-card')?.click()
  })
  await sleep(750)
  await shot('02-metrics-3d-flip.png')

  // 03: 多指标一图秀与院前急救时间轴（发作持续曲线 + ASM 规律服药泳道）
  await page.evaluate(() => {
    window.SEIZURE_APP.state.page = 'timeline'
    window.SEIZURE_APP.state.sub.timeline = 'chart'
    window.SEIZURE_APP.render()
    document.querySelector('.chart-wrap')?.scrollIntoView({ block: 'center' })
  })
  await sleep(400)
  await shot('03-onemap.png')

  if (consoleErrors.length) {
    console.error('Console errors detected:', consoleErrors)
    process.exitCode = 1
  } else {
    console.log('✓ 0 console/page errors. All screenshots captured successfully.')
  }
} finally {
  await browser.close()
  server.close()
}
