/**
 * 领域服务（小定惊宝 SeizurePal · CX-014F 癫痫持续状态 / 肿瘤相关惊厥急症）：
 * 把「安全数据根 → SQLite 持久化 → 演示播种 → 读模型 → MinerU 闭环 → 临床试验查询」封装在一个可测对象里。
 */
import { join, dirname } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  openStore, closeStore, migrate, seedDemoData, hasDemoData,
  readBootstrap, bootstrapForExit, readDerivedStatus,
  listSubjects, createSubject, deleteSubject, addRecord, saveHospital,
} from '../lib/db.mjs'
import {
  resolveMineruToken, saveMineruToken, MINERU_TOKEN_URL, defaultTokenFile,
  importFiles, extractObservationCandidates, extractWithMineru, describeMineruFailure,
} from './mineru.js'
import { DB_FILE, HOME_DIR } from '../lib/identity.js'
import { version, displayVersion, build as buildDate } from '../lib/version.js'

const HERE = dirname(fileURLToPath(import.meta.url))

export class Workbench {
  constructor({ root, seedDemo = true, tokenFile = null } = {}) {
    if (typeof root !== 'string' || root.trim() === '') throw new Error('Workbench 需要 root（用户安全资料目录）')
    this.root = root
    this.dbFile = join(root, DB_FILE)
    this.db = null
    this.seedDemo = seedDemo
    this.tokenFile = tokenFile
  }

  open() {
    if (this.db) return this
    this.db = openStore(this.dbFile)
    this.migrations = migrate(this.db)
    if (!this._rootApplied) {
      this._rootApplied = true
      try {
        const row = this.db.prepare("SELECT value FROM app_setting WHERE key='data_root'").get()
        if (row?.value && row.value !== this.root && existsSync(row.value)) {
          closeStore(this.db)
          this.root = row.value
          this.dbFile = join(this.root, DB_FILE)
          this.db = openStore(this.dbFile)
          this.migrations = migrate(this.db)
        }
      } catch { /* 首次运行忽略 */ }
    }
    this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 }
    return this
  }

  get dataRoot() { return this.root }

  setDataRoot(nextRoot) {
    this.open()
    const dir = String(nextRoot || '').trim()
    if (!dir || dir === this.root) return this.root
    const prevRoot = this.root
    const prevFile = this.dbFile
    closeStore(this.db)
    this.db = null
    try {
      this.dbFile = join(dir, DB_FILE)
      this.db = openStore(this.dbFile)
      this.migrations = migrate(this.db)
      this.root = dir
      this.db.prepare("INSERT INTO app_setting(key,value,updated_at) VALUES('data_root',?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").run(dir)
      this.seeded = this.seedDemo ? seedDemoData(this.db) : { skipped: true, profiles: 0 }
      return this.root
    } catch (error) {
      this.root = prevRoot
      this.dbFile = prevFile
      try { this.db = openStore(this.dbFile) } catch { this.db = null }
      throw error
    }
  }

  listSubjects() {
    this.open()
    return listSubjects(this.db)
  }

  createSubject(input) {
    this.open()
    return createSubject(this.db, input)
  }

  deleteSubject(profileKey) {
    this.open()
    return deleteSubject(this.db, profileKey)
  }

  addRecord(input) {
    this.open()
    return addRecord(this.db, input)
  }

  getSetting(key) {
    this.open()
    if (!/^se\.[\w:.-]{1,80}$/.test(String(key))) throw new Error('非法 setting key')
    const row = this.db.prepare('SELECT value FROM app_setting WHERE key=?').get(key)
    return row ? row.value : null
  }

  setSetting(key, value) {
    this.open()
    if (!/^se\.[\w:.-]{1,80}$/.test(String(key))) throw new Error('非法 setting key')
    const v = String(value == null ? '' : value)
    if (v.length > 200000) throw new Error('值过大')
    this.db.prepare("INSERT INTO app_setting(key,value,updated_at) VALUES(?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at").run(key, v)
    return { key, ok: true }
  }

  saveHospital(input) {
    this.open()
    return saveHospital(this.db, input)
  }

  mineruStatus() {
    const resolved = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile })
    return {
      tokenUrl: MINERU_TOKEN_URL,
      configured: !!resolved,
      source: resolved?.source ?? null,
      masked: resolved ? '****' + String(resolved.token).slice(-4) : null,
      tokenFile: resolved?.source === 'file' ? (this.tokenFile || defaultTokenFile()) : null,
      note: resolved
        ? (resolved.source === 'file'
          ? '已从本机密钥文件读取（0600）；只显示后 4 位'
          : '来自环境变量 MINERU_TOKEN（兜底来源）；建议在设置页保存到本机密钥文件')
        : '未配置：可在设置页手工填入并保存到本机密钥文件（.gitignore 已忽略）',
    }
  }

  saveMineruToken(input = {}) {
    const token = String(input?.token ?? input ?? '').trim()
    const result = saveMineruToken(token, { tokenFile: this.tokenFile })
    if (!result.saved) return { ok: false, error: result.reason === 'empty-token' ? 'Token 为空，未保存' : 'Token 过长，未保存' }
    const after = resolveMineruToken({ env: process.env, tokenFile: this.tokenFile })
    return {
      ok: true,
      path: result.path,
      masked: after ? '****' + String(after.token).slice(-4) : null,
    }
  }

  mineruImport({ profileKey, files } = {}) {
    this.open()
    const batch = importFiles(files)
    const ins = this.db.prepare('INSERT INTO import_batches (profile_key, source_file, parsed_count, accepted_count, status) VALUES (?,?,?,?,?)')
    const r = ins.run(profileKey || 'profile-a', (batch.accepted[0]?.name) || 'unnamed', 0, 0, 'queued')
    return { ok: true, batchId: batch.batchId, batchRowId: Number(r.lastInsertRowid), accepted: batch.accepted, rejected: batch.rejected }
  }

  mineruExtractLocal({ batchRowId, name, text } = {}) {
    this.open()
    const candidates = extractObservationCandidates(text, { dateHint: new Date().toISOString().slice(0, 10) })
    const ins = this.db.prepare(`INSERT INTO observation_candidates
      (file_id, batch_id, metric_key, candidate_value, candidate_unit, confidence_score, in_use, review_note)
      VALUES (NULL, ?, ?, ?, ?, ?, 0, ?)`)
    const saved = []
    for (const c of candidates) {
      const res = ins.run(String(batchRowId || 'batch-0'), c.payload.metricCode, c.payload.valueNum, c.payload.unitRaw || null, c.payload.confidence, c.payload.sourceLine || null)
      saved.push({ candidateId: Number(res.lastInsertRowid), metricKey: c.payload.metricCode, value: c.payload.valueNum, unit: c.payload.unitRaw })
    }
    return { ok: true, candidates: saved }
  }

  mineruVerify({ profileKey, acceptIds = [] } = {}) {
    this.open()
    const accepted = []
    for (const id of acceptIds) {
      const row = this.db.prepare('SELECT * FROM observation_candidates WHERE id = ?').get(id)
      if (row) {
        this.db.prepare('UPDATE observation_candidates SET in_use = 1 WHERE id = ?').run(id)
        this.addRecord({
          kind: 'lab',
          profileKey: profileKey || 'profile-a',
          payload: {
            metricKey: row.metric_key,
            value: row.candidate_value,
            date: new Date().toISOString().slice(0, 10),
            sourceKind: 'mineru-verify',
          },
        })
        accepted.push(id)
      }
    }
    return { ok: true, accepted }
  }

  close() {
    if (this.db) { closeStore(this.db); this.db = null }
  }

  get stats() {
    if (!this.db) return null
    return {
      profiles: Number(this.db.prepare('SELECT COUNT(*) c FROM subjects').get().c),
      metrics: Number(this.db.prepare('SELECT COUNT(*) c FROM metric_defs').get().c),
      labs: Number(this.db.prepare('SELECT COUNT(*) c FROM metric_observations').get().c),
      hasDemo: hasDemoData(this.db),
    }
  }

  bootstrap() {
    this.open()
    return readBootstrap(this.db)
  }

  bootstrapForExit(exit = 'export') {
    this.open()
    return bootstrapForExit(this.db, exit)
  }

  derivedStatus(profileKey, today) {
    this.open()
    return readDerivedStatus(this.db, profileKey, today)
  }

  status() {
    return {
      version, displayVersion, buildDate,
      homeDir: HOME_DIR,
      dbFile: DB_FILE,
      root: this.root,
      capabilities: ['bootstrap', 'health', 'data-root', 'subjects', 'records', 'trials'],
      stats: this.stats,
      seeded: this.seeded ?? null,
      migrations: this.migrations ?? null,
    }
  }

  trialMatch(keyword) {
    const jsonPath = join(HERE, '..', 'research', 'trials-snapshot.json')
    if (existsSync(jsonPath)) {
      const snap = JSON.parse(readFileSync(jsonPath, 'utf8'))
      const kw = String(keyword || '').trim().toLowerCase()
      const all = snap.studies || snap.trials || []
      const hits = kw ? all.filter((t) => JSON.stringify(t).toLowerCase().includes(kw)) : all
      return {
        available: true,
        snapshotDate: snap.snapshotDate || '2026-11-28',
        total: all.length,
        returned: Math.min(60, hits.length),
        records: hits.slice(0, 60),
        honestyNote: '登记状态一律「未核实」；是否可入组需人工核对官方登记页的入排条件；未结构化项标为待确认，快照会过期。',
      }
    }
    return { available: false, reason: 'research/trials-snapshot.json 不可用', records: [] }
  }
}

export { readBootstrap, seedDemoData, openStore, closeStore }
