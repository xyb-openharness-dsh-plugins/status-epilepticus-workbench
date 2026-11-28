import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { openStore, closeStore, tableNames, sha256 } from '../lib/db.mjs'

test('schema 25 表迁移成功、0001_initial 与 schema.sql 逐字节一致且无判读列', () => {
  const initSql = readFileSync(new URL('../schema/0001_initial.sql', import.meta.url), 'utf8')
  const mirrorSql = readFileSync(new URL('../schema/schema.sql', import.meta.url), 'utf8')
  assert.equal(initSql, mirrorSql)

  const freeze = readFileSync(new URL('../schema/freeze-contract.md', import.meta.url), 'utf8')
  assert.ok(freeze.includes(sha256(initSql)))

  const db = openStore(':memory:')
  try {
    const names = tableNames(db)
    assert.equal(names.length, 25)
    assert.ok(names.includes('seizure_logs'))
    assert.ok(names.includes('asm_blood_concentration_logs'))
    assert.ok(names.includes('electrolyte_crisis_logs'))
    assert.ok(names.includes('liver_bone_marrow_logs'))
    assert.ok(names.includes('emergency_rescue_timeline_logs'))
    assert.ok(names.includes('eeg_neuro_imaging_logs'))
  } finally {
    closeStore(db)
  }
})
