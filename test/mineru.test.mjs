import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Workbench } from '../dsh/workbench.js'
import { extractObservationCandidates, resolveMineruToken } from '../dsh/mineru.js'

test('MinerU 本机文本抽取惊厥与抗癫痫药核心指标、候选核对入库', () => {
  const txt = `2026-11-28
最长单次发作持续时长: 1.5 min
每周发作频次: 1 次/周
左乙拉西坦谷浓度: 28.5 μg/mL
血钠: 138.2 mmol/L
ALT: 32 U/L
血小板: 180 ×10^9/L`
  const cands = extractObservationCandidates(txt)
  assert.ok(cands.length >= 4)
  assert.ok(cands.some((c) => c.payload.metricCode === 'SEIZURE_MAX_DURATION' && c.payload.valueNum === 1.5))
  assert.ok(cands.some((c) => c.payload.metricCode === 'LEVETIRACETAM_TROUGH' && c.payload.valueNum === 28.5))

  const dir = mkdtempSync(join(tmpdir(), 'se-mineru-'))
  const wb = new Workbench({ root: dir })
  try {
    wb.open()
    const imp = wb.mineruImport({ profileKey: 'profile-a', files: [{ name: 'seizure.txt', size: 120 }] })
    assert.equal(imp.ok, true)
    const ext = wb.mineruExtractLocal({ batchRowId: imp.batchRowId, name: 'seizure.txt', text: txt })
    assert.ok(ext.candidates.length >= 4)
    const ver1 = wb.mineruVerify({ profileKey: 'profile-a', acceptIds: [ext.candidates[0].candidateId] })
    assert.equal(ver1.accepted.length, 1)

    const tokenRes = resolveMineruToken({ readFileFn: () => 'file-tok', env: { MINERU_TOKEN: 'env-tok' } })
    assert.equal(tokenRes.source, 'file')
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
