import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Workbench } from '../dsh/workbench.js'
import { createHandler, serveStandalone, checkDataDir, resolveStatic } from '../dsh/server.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

test('HTTP 服务：/api/bootstrap、/api/trials、静态资源、路径穿越拦截与数据目录守卫', async () => {
  assert.equal(checkDataDir('/tmp/bad').ok, false)
  assert.equal(checkDataDir('/Users/demo/Desktop').ok, false)
  assert.equal(checkDataDir('/Users/demo/status-epilepticus-data').ok, true)
  assert.equal(resolveStatic(join(ROOT, 'public'), '/../package.json'), null)

  const dir = mkdtempSync(join(tmpdir(), 'se-http-'))
  const wb = new Workbench({ root: dir })
  wb.open()
  const handler = createHandler({
    apiBase: '',
    publicDir: join(ROOT, 'public'),
    services: {
      version: '0.1.0',
      displayVersion: 'v0.1.0',
      buildDate: '2026-11-28',
      capabilities: ['health', 'bootstrap', 'trials'],
      bootstrap: () => wb.bootstrap(),
      trialMatch: (kw) => wb.trialMatch(kw),
      getSetting: (k) => wb.getSetting(k),
      setSetting: (k, v) => wb.setSetting(k, v),
    },
  })
  const server = await serveStandalone({ port: 0, handler })
  try {
    const port = server.address().port
    const b = await fetch(`http://127.0.0.1:${port}/api/bootstrap`).then((r) => r.json())
    assert.equal(b.METRIC_GROUPS.length, 4)
    assert.equal(b.profiles.length, 2)

    const t = await fetch(`http://127.0.0.1:${port}/api/trials`).then((r) => r.json())
    assert.equal(t.available, true)
    assert.ok(t.records.length >= 6)

    const postHosp = await fetch(`http://127.0.0.1:${port}/api/settings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: 'se.hosp.test', value: JSON.stringify([{ id: 'h1', name: '示例中心医院', verified: true }]) }),
    })
    assert.equal(postHosp.status, 200)
    const getHosp = await fetch(`http://127.0.0.1:${port}/api/settings?key=se.hosp.test`).then((r) => r.json())
    const parsedHosp = JSON.parse(getHosp.value)
    assert.equal(parsedHosp[0].name, '示例中心医院')
    assert.equal(parsedHosp[0].verified, true)

    const postScore = await fetch(`http://127.0.0.1:${port}/api/settings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: 'se.score.test', value: JSON.stringify({ stess: 3 }) }),
    })
    assert.equal(postScore.status, 200)
    const getScore = await fetch(`http://127.0.0.1:${port}/api/settings?key=se.score.test`).then((r) => r.json())
    assert.equal(JSON.parse(getScore.value).stess, 3)
  } finally {
    server.close()
    wb.close()
  }

  const wb2 = new Workbench({ root: dir })
  wb2.open()
  try {
    assert.equal(JSON.parse(wb2.getSetting('se.hosp.test'))[0].id, 'h1')
    assert.equal(JSON.parse(wb2.getSetting('se.score.test')).stess, 3)
  } finally {
    wb2.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
