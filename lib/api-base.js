/**
 * apiBase 校验与 URL 构建（小定惊宝 SeizurePal）。
 * 只认两种合法形态：
 *   1. ''（独立开发态 / standalone）；
 *   2. '/api/status-epilepticus'（宿主托管态 / hosted）。
 */
export function validateApiBase(apiBase) {
  if (apiBase === '') return { ok: true, form: 'standalone' }
  if (apiBase === '/api/status-epilepticus') return { ok: true, form: 'hosted' }
  return { ok: false, error: 'apiBase 必须为空串（独立开发态）或 /api/status-epilepticus（宿主托管态）' }
}

export function detectForm(apiBase) {
  return apiBase === '/api/status-epilepticus' ? 'hosted' : 'standalone'
}

export function buildApiUrl(apiBase, path) {
  const base = apiBase || ''
  const cleanPath = path.startsWith('/') ? path : '/' + path
  return `${base}${cleanPath}`
}

export function guardStartupApiBase(apiBase) {
  const val = validateApiBase(apiBase)
  if (!val.ok) throw new Error(val.error)
  return val.form
}
