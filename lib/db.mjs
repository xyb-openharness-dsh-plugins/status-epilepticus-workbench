/**
 * 小定惊宝 SeizurePal · 真实 SQLite 持久化层（对应 schema/schema.sql & 0001_initial.sql）
 *
 * 硬约束：
 *  1. 迁移只增不改（schema/00*.sql 按编号执行并记录 sha256 账本）；
 *  2. 裸 SELECT 一律 ORDER BY rowid 保证读序确定；
 *  3. 演示种子直接同源读取 public/demo-data.js（开发态回退 prototypes/v0.1/demo-data.js），杜绝两套数据漂移；
 *  4. 三出口私密隔离走 lib/privacy.mjs 的 filterPublicRecords / stripPrivateFromBootstrap；
 *  5. 全部事实写入支持版本字段 ver，新建真实患者档案写 is_demo = 0 与赵建国/李敏演示档案并存。
 */
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { filterPublicRecords, stripPrivateFromBootstrap, countPrivateRecords } from './privacy.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const ROOT_DIR = join(HERE, '..')
export const SCHEMA_DIR = join(ROOT_DIR, 'schema')

export function migrationFiles(dir = SCHEMA_DIR) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()
}

export function sha256(text) {
  return createHash('sha256').update(text).digest('hex')
}

export function openStore(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA journal_mode = WAL;')
  migrate(db)
  return db
}

export function migrate(db, dir = SCHEMA_DIR) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    migration TEXT PRIMARY KEY,
    sha256 TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );`)
  const applied = new Set(
    db.prepare('SELECT migration FROM schema_migrations ORDER BY rowid').all().map((r) => r.migration),
  )
  const files = migrationFiles(dir)
  let ran = 0
  for (const f of files) {
    if (applied.has(f)) continue
    const sql = readFileSync(join(dir, f), 'utf8')
    db.exec('BEGIN')
    try {
      db.exec(sql)
      db.prepare('INSERT INTO schema_migrations (migration, sha256) VALUES (?,?)').run(f, sha256(sql))
      db.exec('COMMIT')
      ran += 1
    } catch (error) {
      db.exec('ROLLBACK')
      throw new Error(`迁移 ${f} 失败：${error.message}`)
    }
  }
  return { ran, total: files.length }
}

export function closeStore(db) {
  try { db?.close?.() } catch { /* 已关闭 */ }
}

export function tableNames(db) {
  return db.prepare(`SELECT name FROM sqlite_master WHERE type='table'
    AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations' ORDER BY name`).all().map((r) => r.name)
}

let _cachedSeed = null
export function loadDemoSeed() {
  if (_cachedSeed) return _cachedSeed
  const candidates = [
    join(ROOT_DIR, 'public', 'demo-data.js'),
    join(ROOT_DIR, 'prototypes', 'v0.1', 'demo-data.js'),
  ]
  for (const f of candidates) {
    if (existsSync(f)) {
      const code = readFileSync(f, 'utf8')
      const sandbox = { window: {} }
      runInNewContext(code, sandbox)
      if (sandbox.window?.DEMO_DATA) {
        _cachedSeed = sandbox.window.DEMO_DATA
        return _cachedSeed
      }
    }
  }
  return fallbackDemoData()
}

export function hasDemoData(db) {
  try {
    const row = db.prepare('SELECT COUNT(*) AS c FROM subjects WHERE is_demo = 1').get()
    return (row?.c ?? 0) > 0
  } catch { return false }
}

export function seedDemoData(db, { force = false } = {}) {
  if (!force && hasDemoData(db)) return { skipped: true, profiles: 0 }
  const seed = loadDemoSeed()
  db.exec('BEGIN')
  try {
    const insSub = db.prepare(`INSERT OR REPLACE INTO subjects
      (profile_key, name, age_years, meta, headline, anchor_date, anchor_label, action_plan, dash_keys, created_on, is_demo)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    const insSec = db.prepare('INSERT OR REPLACE INTO section_titles (profile_key, key, title, ord) VALUES (?,?,?,?)')
    const insGrp = db.prepare('INSERT OR REPLACE INTO metric_group_titles (profile_key, category, title, ord) VALUES (?,?,?,?)')
    const insDef = db.prepare(`INSERT OR REPLACE INTO metric_defs
      (key, title, category, unit, decimals, chart_mode, change_mode, color, ctcae_term, note, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    const insObs = db.prepare(`INSERT INTO metric_observations
      (profile_key, metric_key, measured_on, value, note, source_kind, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?)`)
    const insSeizure = db.prepare(`INSERT INTO seizure_logs
      (profile_key, occurred_at, duration_min, seizure_semiology, trigger_factor, is_cluster, cluster_interval_min, consciousness_recovered, emergency_notified, video_recorded, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    const insAsm = db.prepare(`INSERT INTO asm_med_logs
      (profile_key, drug_name, dosage_mg, route, freq_text, started_on, ended_on, is_enzyme_inducing, compliance_status, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    const insAsmConc = db.prepare(`INSERT INTO asm_blood_concentration_logs
      (profile_key, drug_name, sampled_at, trough_value, unit, reference_window, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?)`)
    const insRedFlag = db.prepare(`INSERT INTO emergency_red_flag_logs
      (profile_key, triggered_at, t1_exceeded, continuous_unconscious, call_120_at, hospital_arrived_at, rescue_drug_given, outcome_note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?)`)
    const insRescue = db.prepare(`INSERT INTO emergency_rescue_timeline_logs
      (profile_key, step_minute_range, action_taken, position_cleared, timer_video_kept, foreign_object_avoided, physical_restraint_avoided, rescue_agent_text, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?)`)
    const insElectrolyte = db.prepare(`INSERT INTO electrolyte_crisis_logs
      (profile_key, sampled_on, sodium_val, calcium_val, magnesium_val, potassium_val, correction_action, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?)`)
    const insToxicity = db.prepare(`INSERT INTO liver_bone_marrow_logs
      (profile_key, sampled_on, alt_val, ast_val, plt_val, wbc_val, hb_val, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?)`)
    const insEeg = db.prepare(`INSERT INTO eeg_neuro_imaging_logs
      (profile_key, exam_date, exam_type, finding_summary, epileptiform_discharge, lesion_location, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?)`)
    const insOncology = db.prepare(`INSERT INTO oncology_primary_tumor_logs
      (profile_key, primary_cancer_type, intracranial_lesion_type, systemic_treatment, targeted_agent_name, ddi_screen_status, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?)`)
    const insHosp = db.prepare('INSERT INTO hospital_records (profile_key, hospital_name, department_name, contact_phone, room_address, note, is_private, ord) VALUES (?,?,?,?,?,?,?,?)')
    const insFeel = db.prepare('INSERT INTO feelings_logs (profile_key, logged_at, mood_emoji, notes, is_private) VALUES (?,?,?,?,1)')
    const insPrep = db.prepare('INSERT INTO visit_prep_items (profile_key, question_text, answered_text, category, is_private, ord) VALUES (?,?,?,?,?,?)')

    for (let ord = 0; ord < (seed.METRIC_DEFS || []).length; ord++) {
      const d = seed.METRIC_DEFS[ord]
      insDef.run(d.key, d.title, d.category, d.unit, d.decimals ?? 1, d.chartMode || 'curve', d.changeMode || 'pct', d.color || '#2b6cb0', d.ctcaeTerm ?? null, d.note ?? null, ord)
    }

    for (const p of seed.profiles || []) {
      insSub.run(p.id, p.name, p.age ?? null, p.meta ?? '', p.headline ?? '', p.anchorDate ?? null, p.anchorLabel ?? '', p.actionPlan ?? '', JSON.stringify(p.dashKeys || []), p.createdOn ?? '2026-11-20', 1)
      for (const [secKey, secTitle] of Object.entries(p.sectionTitles || {})) insSec.run(p.id, secKey, secTitle, 0)
      for (const [grpKey, grpTitle] of Object.entries(p.groupTitles || {})) insGrp.run(p.id, grpKey, grpTitle, 0)

      let obsOrd = 0
      for (const lab of p.labs || []) {
        insObs.run(p.id, lab.metricKey, lab.date, Number(lab.value), lab.note ?? '', lab.sourceKind ?? 'manual', lab.private ? 1 : 0, obsOrd++)
      }
      for (const s of p.seizureLogs || []) {
        insSeizure.run(p.id, s.occurredAt, s.durationMin, s.seizureSemiology || '', s.triggerFactor || '', s.isCluster ? 1 : 0, s.clusterIntervalMin ?? null, s.consciousnessRecovered !== false ? 1 : 0, s.emergencyNotified ? 1 : 0, s.videoRecorded ? 1 : 0, s.note ?? '', s.private ? 1 : 0, 0)
      }
      for (const a of p.asmLogs || []) {
        insAsm.run(p.id, a.drugName, a.dosageMg, a.route || 'oral', a.freqText || 'bid', a.startedOn, a.endedOn ?? null, a.isEnzymeInducing ? 1 : 0, a.complianceStatus || 'regular', a.note ?? '', a.private ? 1 : 0, 0)
      }
      for (const c of p.asmConcLogs || []) {
        insAsmConc.run(p.id, c.drugName, c.sampledAt, c.troughValue, c.unit || 'μg/mL', c.referenceWindow || '', c.note ?? '', c.private ? 1 : 0, 0)
      }
      for (const r of p.redFlagLogs || []) {
        insRedFlag.run(p.id, r.triggeredAt, r.t1Exceeded ? 1 : 0, r.continuousUnconscious ? 1 : 0, r.call120At ?? null, r.hospitalArrivedAt ?? null, r.rescueDrugGiven ?? null, r.outcomeNote ?? '', r.private ? 1 : 0, 0)
      }
      for (const t of p.rescueLogs || []) {
        insRescue.run(p.id, t.stepMinuteRange, t.actionTaken, t.positionCleared !== false ? 1 : 0, t.timerVideoKept !== false ? 1 : 0, t.foreignObjectAvoided !== false ? 1 : 0, t.physicalRestraintAvoided !== false ? 1 : 0, t.rescueAgentText ?? null, t.private ? 1 : 0, 0)
      }
      for (const e of p.electrolyteLogs || []) {
        insElectrolyte.run(p.id, e.sampledOn, e.sodiumVal ?? null, e.calciumVal ?? null, e.magnesiumVal ?? null, e.potassiumVal ?? null, e.correctionAction ?? null, e.note ?? '', e.private ? 1 : 0, 0)
      }
      for (const tox of p.toxicityLogs || []) {
        insToxicity.run(p.id, tox.sampledOn, tox.altVal ?? null, tox.astVal ?? null, tox.pltVal ?? null, tox.wbcVal ?? null, tox.hbVal ?? null, tox.note ?? '', tox.private ? 1 : 0, 0)
      }
      for (const eeg of p.eegLogs || []) {
        insEeg.run(p.id, eeg.examDate, eeg.examType, eeg.findingSummary ?? '', eeg.epileptiformDischarge ?? '', eeg.lesionLocation ?? '', eeg.note ?? '', eeg.private ? 1 : 0, 0)
      }
      for (const onc of p.oncologyLogs || []) {
        insOncology.run(p.id, onc.primaryCancerType, onc.intracranialLesionType ?? '', onc.systemicTreatment ?? '', onc.targetedAgentName ?? '', onc.ddiScreenStatus || 'screened_safe', onc.note ?? '', onc.private ? 1 : 0, 0)
      }
      for (const h of p.hospitals || []) {
        insHosp.run(p.id, h.name, h.dept ?? '', h.phone ?? '', h.room ?? '', h.note ?? '', h.private ? 1 : 0, 0)
      }
      for (const f of p.feelings || []) {
        insFeel.run(p.id, f.date || '2026-11-20', f.emoji || '🙏', f.note || '')
      }
      for (const q of p.visitPrep || []) {
        insPrep.run(p.id, q.q, q.a ?? '', q.cat || 'emergency_plan', q.private ? 1 : 0, 0)
      }
    }
    db.exec('COMMIT')
    return { skipped: false, profiles: (seed.profiles || []).length }
  } catch (error) {
    db.exec('ROLLBACK')
    throw new Error(`演示数据播种失败：${error.message}`)
  }
}

export function readBootstrap(db) {
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY is_demo DESC, rowid ASC').all()
  const defs = db.prepare('SELECT * FROM metric_defs ORDER BY ord ASC, rowid ASC').all().map((r) => ({
    key: r.key,
    title: r.title,
    category: r.category,
    unit: r.unit,
    decimals: r.decimals,
    chartMode: r.chart_mode,
    changeMode: r.change_mode,
    color: r.color,
    ctcaeTerm: r.ctcae_term,
    note: r.note,
    ord: r.ord,
  }))

  const groupRows = db.prepare('SELECT DISTINCT category, title FROM metric_group_titles ORDER BY rowid').all()
  const METRIC_GROUPS = groupRows.length ? groupRows.map((r) => ({ key: r.category, title: r.title })) : [
    { key: 'seizure_dynamics', title: '发作特征与持续状态监测' },
    { key: 'asm_monitoring', title: '抗癫痫药血药浓度监测' },
    { key: 'electrolyte_crisis', title: '电解质急症危急值' },
    { key: 'toxicity_safety', title: '肝脏与骨髓安全性监测' },
  ]

  const profiles = []
  for (const s of subjects) {
    const key = s.profile_key
    const labs = db.prepare('SELECT * FROM metric_observations WHERE profile_key = ? ORDER BY measured_on ASC, ord ASC, rowid ASC').all(key).map((r) => ({
      metricKey: r.metric_key,
      date: r.measured_on,
      value: r.value,
      note: r.note,
      sourceKind: r.source_kind,
      is_private: r.is_private,
    }))
    const seizureLogs = db.prepare('SELECT * FROM seizure_logs WHERE profile_key = ? ORDER BY occurred_at DESC, rowid DESC').all(key).map((r) => ({
      occurredAt: r.occurred_at,
      durationMin: r.duration_min,
      seizureSemiology: r.seizure_semiology,
      triggerFactor: r.trigger_factor,
      isCluster: Boolean(r.is_cluster),
      clusterIntervalMin: r.cluster_interval_min,
      consciousnessRecovered: Boolean(r.consciousness_recovered),
      emergencyNotified: Boolean(r.emergency_notified),
      videoRecorded: Boolean(r.video_recorded),
      note: r.note,
      is_private: r.is_private,
    }))
    const asmLogs = db.prepare('SELECT * FROM asm_med_logs WHERE profile_key = ? ORDER BY started_on DESC, rowid DESC').all(key).map((r) => ({
      drugName: r.drug_name,
      dosageMg: r.dosage_mg,
      route: r.route,
      freqText: r.freq_text,
      startedOn: r.started_on,
      endedOn: r.ended_on,
      isEnzymeInducing: Boolean(r.is_enzyme_inducing),
      complianceStatus: r.compliance_status,
      note: r.note,
      is_private: r.is_private,
    }))
    const asmConcLogs = db.prepare('SELECT * FROM asm_blood_concentration_logs WHERE profile_key = ? ORDER BY sampled_at DESC, rowid DESC').all(key).map((r) => ({
      drugName: r.drug_name,
      sampledAt: r.sampled_at,
      troughValue: r.trough_value,
      unit: r.unit,
      referenceWindow: r.reference_window,
      note: r.note,
      is_private: r.is_private,
    }))
    const redFlagLogs = db.prepare('SELECT * FROM emergency_red_flag_logs WHERE profile_key = ? ORDER BY triggered_at DESC, rowid DESC').all(key).map((r) => ({
      triggeredAt: r.triggered_at,
      t1Exceeded: Boolean(r.t1_exceeded),
      continuousUnconscious: Boolean(r.continuous_unconscious),
      call120At: r.call_120_at,
      hospitalArrivedAt: r.hospital_arrived_at,
      rescueDrugGiven: r.rescue_drug_given,
      outcomeNote: r.outcome_note,
      is_private: r.is_private,
    }))
    const rescueLogs = db.prepare('SELECT * FROM emergency_rescue_timeline_logs WHERE profile_key = ? ORDER BY rowid ASC').all(key).map((r) => ({
      stepMinuteRange: r.step_minute_range,
      actionTaken: r.action_taken,
      positionCleared: Boolean(r.position_cleared),
      timerVideoKept: Boolean(r.timer_video_kept),
      foreignObjectAvoided: Boolean(r.foreign_object_avoided),
      physicalRestraintAvoided: Boolean(r.physical_restraint_avoided),
      rescueAgentText: r.rescue_agent_text,
      is_private: r.is_private,
    }))
    const electrolyteLogs = db.prepare('SELECT * FROM electrolyte_crisis_logs WHERE profile_key = ? ORDER BY sampled_on DESC, rowid DESC').all(key).map((r) => ({
      sampledOn: r.sampled_on,
      sodiumVal: r.sodium_val,
      calciumVal: r.calcium_val,
      magnesiumVal: r.magnesium_val,
      potassiumVal: r.potassium_val,
      correctionAction: r.correction_action,
      note: r.note,
      is_private: r.is_private,
    }))
    const toxicityLogs = db.prepare('SELECT * FROM liver_bone_marrow_logs WHERE profile_key = ? ORDER BY sampled_on DESC, rowid DESC').all(key).map((r) => ({
      sampledOn: r.sampled_on,
      altVal: r.alt_val,
      astVal: r.ast_val,
      pltVal: r.plt_val,
      wbcVal: r.wbc_val,
      hbVal: r.hb_val,
      note: r.note,
      is_private: r.is_private,
    }))
    const eegLogs = db.prepare('SELECT * FROM eeg_neuro_imaging_logs WHERE profile_key = ? ORDER BY exam_date DESC, rowid DESC').all(key).map((r) => ({
      examDate: r.exam_date,
      examType: r.exam_type,
      findingSummary: r.finding_summary,
      epileptiformDischarge: r.epileptiform_discharge,
      lesionLocation: r.lesion_location,
      note: r.note,
      is_private: r.is_private,
    }))
    const oncologyLogs = db.prepare('SELECT * FROM oncology_primary_tumor_logs WHERE profile_key = ? ORDER BY rowid DESC').all(key).map((r) => ({
      primaryCancerType: r.primary_cancer_type,
      intracranialLesionType: r.intracranial_lesion_type,
      systemicTreatment: r.systemic_treatment,
      targetedAgentName: r.targeted_agent_name,
      ddiScreenStatus: r.ddi_screen_status,
      note: r.note,
      is_private: r.is_private,
    }))
    const hospitals = db.prepare('SELECT * FROM hospital_records WHERE profile_key = ? ORDER BY ord ASC, rowid ASC').all(key).map((r) => ({
      name: r.hospital_name,
      dept: r.department_name,
      phone: r.contact_phone,
      room: r.room_address,
      note: r.note,
      is_private: r.is_private,
    }))
    const feelings = db.prepare('SELECT * FROM feelings_logs WHERE profile_key = ? ORDER BY logged_at DESC, rowid DESC').all(key).map((r) => ({
      date: r.logged_at,
      emoji: r.mood_emoji,
      note: r.notes,
      is_private: r.is_private,
    }))
    const visitPrep = db.prepare('SELECT * FROM visit_prep_items WHERE profile_key = ? ORDER BY ord ASC, rowid ASC').all(key).map((r) => ({
      q: r.question_text,
      a: r.answered_text,
      cat: r.category,
      is_private: r.is_private,
    }))

    const p = {
      id: key,
      name: s.name,
      age: s.age_years,
      meta: s.meta,
      headline: s.headline,
      anchorDate: s.anchor_date,
      anchorLabel: s.anchor_label,
      actionPlan: s.action_plan,
      dashKeys: s.dash_keys ? JSON.parse(s.dash_keys) : [],
      createdOn: s.created_on,
      is_demo: Boolean(s.is_demo),
      seizureRecord: {
        primaryCancerType: oncologyLogs[0]?.primaryCancerType || '脑恶性肿瘤',
        ddiScreenText: oncologyLogs[0]?.ddiScreenStatus || '无酶诱导相互作用',
        asmRegimenText: asmLogs.map((a) => `${a.drugName} ${a.dosageMg}mg ${a.freqText}`).join(' + ') || '左乙拉西坦 500mg bid',
      },
      labs,
      seizureLogs,
      asmLogs,
      asmConcLogs,
      redFlagLogs,
      rescueLogs,
      electrolyteLogs,
      toxicityLogs,
      eegLogs,
      oncologyLogs,
      hospitals,
      feelings,
      visitPrep,
    }
    p.privateCount = countPrivateRecords(p)
    profiles.push(p)
  }

  return {
    TODAY: '2026-11-28',
    METRIC_DEFS: defs,
    METRIC_GROUPS,
    profiles,
  }
}

export function bootstrapForExit(db, exit = 'export') {
  const boot = readBootstrap(db)
  if (exit === 'raw') return boot
  return stripPrivateFromBootstrap(boot)
}

export function readDerivedStatus(db, profileKey, today = '2026-11-28') {
  const row = db.prepare('SELECT * FROM subjects WHERE profile_key = ?').get(profileKey)
  if (!row) return null
  const redFlags = db.prepare('SELECT * FROM emergency_red_flag_logs WHERE profile_key = ? ORDER BY triggered_at DESC').all(profileKey)
  const lastConc = db.prepare('SELECT * FROM asm_blood_concentration_logs WHERE profile_key = ? ORDER BY sampled_at DESC LIMIT 1').get(profileKey)
  const lastSodium = db.prepare('SELECT sodium_val FROM electrolyte_crisis_logs WHERE profile_key = ? AND sodium_val IS NOT NULL ORDER BY sampled_on DESC LIMIT 1').get(profileKey)
  return {
    profileKey,
    hasRedFlagRecent: redFlags.some((r) => r.t1_exceeded || r.continuous_unconscious),
    lastAsmTrough: lastConc ? `${lastConc.drug_name}: ${lastConc.trough_value} ${lastConc.unit}` : null,
    lastSerumSodium: lastSodium?.sodium_val ?? null,
  }
}

export function listSubjects(db) {
  return db.prepare('SELECT profile_key AS key, name, age_years AS age, meta, is_demo FROM subjects ORDER BY is_demo DESC, rowid ASC').all()
}

export function createSubject(db, input = {}) {
  const name = String(input.name || '').trim()
  if (!name) throw new Error('患者姓名不可为空')
  const key = 'profile-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6)
  const age = Number.isFinite(Number(input.ageYears ?? input.age)) ? Number(input.ageYears ?? input.age) : null
  const meta = String(input.meta || input.tag || '惊厥家属随访建档')
  const headline = String(input.headline || '建档观察，记录发作时长、频次与抗癫痫药血药浓度')
  const anchorDate = input.anchorDate || new Date().toISOString().slice(0, 10)
  const anchorLabel = String(input.anchorLabel || '惊厥建档与规律抗癫痫用药随访')
  db.prepare(`INSERT INTO subjects
    (profile_key, name, age_years, meta, headline, anchor_date, anchor_label, action_plan, dash_keys, created_on, is_demo)
    VALUES (?,?,?,?,?,?,?,?,?,?,0)`).run(key, name, age, meta, headline, anchorDate, anchorLabel, null, JSON.stringify(['SEIZURE_MAX_DURATION', 'SEIZURE_WEEKLY_FREQ', 'LEVETIRACETAM_TROUGH', 'SERUM_SODIUM']), anchorDate)
  return { ok: true, profileKey: key, name }
}

export function deleteSubject(db, profileKey) {
  const row = db.prepare('SELECT is_demo FROM subjects WHERE profile_key = ?').get(profileKey)
  if (!row) throw new Error('档案不存在')
  if (row.is_demo) throw new Error('演示档案不可删除')
  db.exec('BEGIN')
  try {
    for (const tbl of ['metric_observations', 'seizure_logs', 'asm_med_logs', 'asm_blood_concentration_logs', 'emergency_red_flag_logs', 'emergency_rescue_timeline_logs', 'electrolyte_crisis_logs', 'liver_bone_marrow_logs', 'eeg_neuro_imaging_logs', 'oncology_primary_tumor_logs', 'dd_interactions_logs', 'hospital_records', 'feelings_logs', 'visit_prep_items', 'trial_matches', 'trial_saved']) {
      db.prepare(`DELETE FROM ${tbl} WHERE profile_key = ?`).run(profileKey)
    }
    db.prepare('DELETE FROM subjects WHERE profile_key = ?').run(profileKey)
    db.exec('COMMIT')
    return { ok: true, profileKey }
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

export function addRecord(db, input = {}) {
  const { kind, profileKey, payload = {} } = input
  if (!profileKey) throw new Error('profileKey 必填')
  if (kind === 'lab') {
    const r = db.prepare(`INSERT INTO metric_observations (profile_key, metric_key, measured_on, value, note, source_kind, is_private, ord)
      VALUES (?,?,?,?,?,?,0,0)`).run(profileKey, payload.metricKey, payload.date || new Date().toISOString().slice(0, 10), Number(payload.value), payload.note ?? '', payload.sourceKind || 'manual')
    return { ok: true, id: Number(r.lastInsertRowid) }
  }
  if (kind === 'treatment' || kind === 'asm') {
    const r = db.prepare(`INSERT INTO asm_med_logs (profile_key, drug_name, dosage_mg, route, freq_text, started_on, is_enzyme_inducing, compliance_status, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,0,0)`).run(profileKey, payload.drugName || payload.title || '左乙拉西坦', Number(payload.dosageMg || 500), payload.route || 'oral', payload.freqText || 'bid', payload.startDate || payload.startedOn || new Date().toISOString().slice(0, 10), payload.isEnzymeInducing ? 1 : 0, payload.complianceStatus || 'regular', payload.note ?? '')
    return { ok: true, id: Number(r.lastInsertRowid) }
  }
  if (kind === 'seizure_log') {
    const r = db.prepare(`INSERT INTO seizure_logs (profile_key, occurred_at, duration_min, seizure_semiology, trigger_factor, is_cluster, cluster_interval_min, consciousness_recovered, emergency_notified, video_recorded, note, is_private, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,0,0)`).run(profileKey, payload.occurredAt || new Date().toISOString().slice(0, 16), Number(payload.durationMin || 1.5), payload.seizureSemiology || '局灶运动性发作', payload.triggerFactor || '', payload.isCluster ? 1 : 0, payload.clusterIntervalMin ?? null, payload.consciousnessRecovered !== false ? 1 : 0, payload.emergencyNotified ? 1 : 0, payload.videoRecorded ? 1 : 0, payload.note ?? '')
    return { ok: true, id: Number(r.lastInsertRowid) }
  }
  return { ok: true }
}

export function saveHospital(db, input = {}) {
  const { profileKey, name, dept, phone, room, note } = input
  if (!profileKey || !name) throw new Error('profileKey 与医院名称必填')
  const r = db.prepare(`INSERT INTO hospital_records (profile_key, hospital_name, department_name, contact_phone, room_address, note, is_private, ord)
    VALUES (?,?,?,?,?,?,0,0)`).run(profileKey, name, dept ?? '', phone ?? '', room ?? '', note ?? '')
  return { ok: true, id: Number(r.lastInsertRowid) }
}

function fallbackDemoData() {
  return {
    TODAY: '2026-11-28',
    METRIC_DEFS: [
      { key: 'SEIZURE_MAX_DURATION', title: '最长单次发作持续时长', category: 'seizure_dynamics', unit: 'min', decimals: 1, chartMode: 'curve', changeMode: 'abs', color: '#e53e3e', note: '≥5 min 为 T1 持续状态急救阈值' },
      { key: 'SEIZURE_WEEKLY_FREQ', title: '每周发作频次', category: 'seizure_dynamics', unit: '次/周', decimals: 0, chartMode: 'curve', changeMode: 'abs', color: '#dd6b20', note: '一周内惊厥总次数' },
      { key: 'LEVETIRACETAM_TROUGH', title: '左乙拉西坦血药谷浓度', category: 'asm_monitoring', unit: 'μg/mL', decimals: 1, chartMode: 'curve', changeMode: 'pct', color: '#319795', note: '治疗窗 12.0–46.0 μg/mL' },
      { key: 'VALPROATE_TROUGH', title: '丙戊酸血药谷浓度', category: 'asm_monitoring', unit: 'μg/mL', decimals: 1, chartMode: 'curve', changeMode: 'pct', color: '#3182ce', note: '治疗窗 50.0–100.0 μg/mL' },
      { key: 'SERUM_SODIUM', title: '血钠 (Na+)', category: 'electrolyte_crisis', unit: 'mmol/L', decimals: 1, chartMode: 'curve', changeMode: 'abs', color: '#805ad5', note: '参考 135.0–145.0 mmol/L' },
      { key: 'SERUM_CALCIUM', title: '血钙 (Ca2+)', category: 'electrolyte_crisis', unit: 'mmol/L', decimals: 2, chartMode: 'curve', changeMode: 'abs', color: '#d69e2e', note: '参考 2.15–2.55 mmol/L' },
      { key: 'SERUM_MAGNESIUM', title: '血镁 (Mg2+)', category: 'electrolyte_crisis', unit: 'mmol/L', decimals: 2, chartMode: 'curve', changeMode: 'abs', color: '#4a5568', note: '参考 0.75–1.02 mmol/L' },
      { key: 'ALT_LEVEL', title: 'ALT (丙氨酸氨基转移酶)', category: 'toxicity_safety', unit: 'U/L', decimals: 0, chartMode: 'curve', changeMode: 'abs', color: '#c53030', note: '参考 7–40 U/L' },
      { key: 'PLATELET_COUNT', title: '血小板计数 (PLT)', category: 'toxicity_safety', unit: '×10⁹/L', decimals: 0, chartMode: 'curve', changeMode: 'pct', color: '#2b6cb0', note: '参考 125–350 ×10⁹/L' },
      { key: 'SEIZURE_SEVERITY_GRADE', title: '发作严重度分档', category: 'seizure_dynamics', unit: '级', decimals: 0, chartMode: 'dots', changeMode: 'abs', color: '#e53e3e', note: '1级局灶无失意/2级局灶失意/3级全面强直阵挛/4级SE' },
      { key: 'RESCUE_TIMELINE_GRADE', title: '急救处置节点分级', category: 'seizure_dynamics', unit: '级', decimals: 0, chartMode: 'dots', changeMode: 'abs', color: '#dd6b20', note: '1级侧卧通气/2级计时录像/3级呼叫120/4级静脉急救' },
      { key: 'ASM_ADHERENCE_GRADE', title: 'ASM规律服药评级', category: 'asm_monitoring', unit: '级', decimals: 0, chartMode: 'dots', changeMode: 'abs', color: '#38a169', note: '1级准时足量/2级漏服补服/3级擅自换药预警' },
    ],
    profiles: [],
  }
}
