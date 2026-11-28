/**
 * MinerU 六部件（癫痫持续状态 / 肿瘤相关惊厥急症 · 小定惊宝 SeizurePal 版）：
 * 导入 → 队列 → 解析 → 候选（in_use=0）→ 人工核对入库 → 重复冲突分流。
 * Token 解析严格遵守「密钥文件先于环境变量」优先级；不落数据库、不进日志。
 */
import { readFileSync as readFileSyncFn, writeFileSync as writeFileSyncFn, mkdirSync, chmodSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { readZip } from '../lib/zip.js'

export const MINERU_TOKEN_URL = 'https://mineru.net/apiManage/token'
export const SECRETS_FILE = '.secrets/mineru-token'

export function defaultTokenFile() {
  return join(homedir(), '.status-epilepticus-workbench', 'mineru-token')
}

export function resolveToken({ readFileFn, env, tokenFile } = {}) {
  return resolveMineruToken({ readFileFn, env, tokenFile })
}

export function resolveMineruToken({ readFileFn, env, tokenFile } = {}) {
  const read = readFileFn || ((p) => { try { return readFileSyncFn(p, 'utf8') } catch { return null } })
  const secretFile = tokenFile || defaultTokenFile()
  const fromFile = read(secretFile)
  if (fromFile && typeof fromFile === 'string' && fromFile.trim()) return { source: 'file', token: fromFile.trim() }
  const fromEnv = env?.MINERU_TOKEN ?? process.env.MINERU_TOKEN
  if (fromEnv && String(fromEnv).trim()) return { source: 'env', token: String(fromEnv).trim() }
  return null
}

export function saveMineruToken(token, { writeFileFn, tokenFile } = {}) {
  const t = String(token || '').trim()
  if (!t) return { saved: false, reason: 'empty-token' }
  if (t.length > 4096) return { saved: false, reason: 'token-too-long' }
  const file = tokenFile || defaultTokenFile()
  const write = writeFileFn || ((p, s) => {
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSyncFn(p, s, 'utf8')
    try { chmodSync(p, 0o600) } catch { /* 权限收紧失败不阻塞 */ }
    return true
  })
  write(file, t)
  return { saved: true, path: file }
}

export function importFiles(files, { maxBytes = 50 * 1024 * 1024 } = {}) {
  const supported = ['.txt', '.md', '.csv', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.docx', '.xlsx']
  const accepted = []
  const rejected = []
  for (const f of files || []) {
    const name = String(f?.name || '')
    const ext = name.slice(name.lastIndexOf('.')).toLowerCase()
    if (!supported.includes(ext)) rejected.push({ name, reason: 'unsupported-type' })
    else if ((f?.size ?? 0) > maxBytes) rejected.push({ name, reason: 'too-large' })
    else accepted.push({ name, ext, size: f?.size ?? null, localOnly: ['.txt', '.md', '.csv'].includes(ext) })
  }
  return { batchId: 'batch-' + Date.now().toString(36), accepted, rejected }
}

export function enqueue(batch) {
  const jobs = (batch?.accepted || []).map((f, i) => ({
    jobId: `${batch.batchId}-${i}`,
    file: f.name,
    channel: f.localOnly ? 'local' : 'mineru-cloud',
    status: f.localOnly ? 'ready' : 'queued',
  }))
  return { batchId: batch?.batchId ?? null, jobs }
}

export function parseJob(job, { token } = {}) {
  if (job.channel === 'mineru-cloud' && !token) {
    return { ...job, status: 'needsSetup', reason: 'MINERU_TOKEN 未配置（设置页填 Token 后启用云解析）', tokenUrl: MINERU_TOKEN_URL }
  }
  return { ...job, status: job.status === 'ready' || token ? 'parsing' : job.status }
}

const NUM = /^[<>≥≤+-]?\s*\d+(?:\.\d+)?$/

export const METRIC_DICT = [
  { code: 'SEIZURE_MAX_DURATION', names: ['最长单次发作持续时长', '发作持续时长', '单次发作时长', 'SEIZURE_MAX_DURATION'] },
  { code: 'SEIZURE_WEEKLY_FREQ', names: ['每周发作频次', '周发作次数', '发作频次', 'SEIZURE_WEEKLY_FREQ'] },
  { code: 'LEVETIRACETAM_TROUGH', names: ['左乙拉西坦血药谷浓度', '左乙拉西坦谷浓度', '左乙拉西坦浓度', 'LEVETIRACETAM_TROUGH'] },
  { code: 'VALPROATE_TROUGH', names: ['丙戊酸血药谷浓度', '丙戊酸谷浓度', '丙戊酸浓度', 'VALPROATE_TROUGH'] },
  { code: 'SERUM_SODIUM', names: ['血清钠', '血钠', 'Na+', 'SERUM_SODIUM'] },
  { code: 'SERUM_CALCIUM', names: ['血清钙', '血钙', 'Ca2+', 'SERUM_CALCIUM'] },
  { code: 'SERUM_MAGNESIUM', names: ['血清镁', '血镁', 'Mg2+', 'SERUM_MAGNESIUM'] },
  { code: 'ALT_LEVEL', names: ['丙氨酸氨基转移酶', '谷丙转氨酶', 'ALT', 'ALT_LEVEL'] },
  { code: 'PLATELET_COUNT', names: ['血小板计数', '血小板', 'PLT', 'PLATELET_COUNT'] },
]

export function parseLocalText(text, { dateHint } = {}) {
  const out = []
  let currentDate = dateHint ?? null
  const lines = String(text || '').split(/\r?\n/)
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    const dm = line.match(/(\d{4}[-/年]\d{1,2}[-/月]\d{1,2})/)
    if (dm) {
      const parts = dm[1].replace(/年|月|\//g, '-').replace(/日/g, '').split('-')
      currentDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
    }
    for (const entry of METRIC_DICT) {
      for (const name of entry.names) {
        const re = new RegExp('(?:^|\\s|｜|\\|)' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:：\\s]\\s*([<>≥≤+-]?\\s*\\d+(?:\\.\\d+)?)\\s*([a-zA-Z/\\u4e00-\\u9fa5%·°⁹²μµ]+)?', 'i')
        const m = line.match(re)
        if (m && NUM.test(m[1].trim())) {
          out.push({
            code: entry.code,
            metricCode: entry.code,
            valueNum: parseFloat(m[1].replace(/[<>≥≤+]/g, '').trim()),
            valueRaw: m[1].trim(),
            unitRaw: (m[2] || '').trim(),
            occurredAt: currentDate,
            sourceLine: line,
            confidence: 0.95,
          })
          break
        }
      }
    }
  }
  return out
}

export function extractObservationCandidates(text, options = {}) {
  const parsed = parseLocalText(text, options)
  return parsed.map((item, idx) => ({
    candidateId: `cand-${Date.now().toString(36)}-${idx}`,
    payload: item,
  }))
}

export function extractWithMineru(text, options = {}) {
  return extractObservationCandidates(text, options)
}

export function describeMineruFailure(err) {
  return String(err?.message || err || 'MinerU 解析异常')
}
