import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore, closeStore, seedDemoData, readBootstrap, createSubject, deleteSubject, addRecord, saveHospital } from '../lib/db.mjs'

test('SQLite 演示播种、建档、新增惊厥与指标记录与删档闭环', () => {
  const db = openStore(':memory:')
  try {
    const seeded = seedDemoData(db)
    assert.equal(seeded.skipped, false)
    assert.equal(seeded.profiles, 2)

    const boot = readBootstrap(db)
    assert.equal(boot.METRIC_GROUPS.length, 4)
    assert.ok(boot.METRIC_DEFS.length >= 8)
    assert.equal(boot.profiles[0].id, 'profile-a')
    assert.ok(boot.profiles[0].seizureLogs.length >= 1)
    assert.ok(boot.profiles[0].asmLogs.length >= 1)

    const created = createSubject(db, {
      name: '张强',
      ageYears: 55,
      tag: '胶质瘤术后伴局灶惊厥 · 左乙拉西坦',
      primaryCancerType: '脑胶质瘤术后',
      intracranialLesionType: '右侧额叶术后脑软化灶',
      asmRegimenText: '左乙拉西坦片 500mg bid',
    })
    assert.equal(created.ok, true)

    const r1 = addRecord(db, { kind: 'seizure_log', profileKey: created.profileKey, payload: { durationMin: 1.5, seizureSemiology: '右眼上翻，肢体抽动' } })
    assert.equal(r1.ok, true)
    const r2 = addRecord(db, { kind: 'lab', profileKey: created.profileKey, payload: { metricKey: 'LEVETIRACETAM_TROUGH', value: 25.4 } })
    assert.equal(r2.ok, true)
    const r3 = addRecord(db, { kind: 'treatment', profileKey: created.profileKey, payload: { drugName: '左乙拉西坦', dosageMg: 500, freqText: 'bid' } })
    assert.equal(r3.ok, true)
    const r4 = saveHospital(db, { profileKey: created.profileKey, name: '北京天坛医院', dept: '神经外科/癫痫中心门诊' })
    assert.equal(r4.ok, true)

    const del = deleteSubject(db, created.profileKey)
    assert.equal(del.ok, true)
  } finally {
    closeStore(db)
  }
})
