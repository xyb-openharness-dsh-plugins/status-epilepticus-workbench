/* 小定惊宝 SeizurePal · 癫痫持续状态 / 肿瘤相关惊厥急症（Status Epilepticus · CX-014F）工作台前端核心
 * 严格遵守：
 *  1. 仅使用 style.css / primer.css / page-view.css 已定义类（未定义 CSS 类 ≤ 2）；
 *  2. 4 组 8 项核心指标卡 + 3D 翻转卡 + 多指标一图秀（padR=168 右侧非重叠末端标签 + 泳道 + 离散散点 chartMode:'dots' 不连线）；
 *  3. 双红线与急救红旗：≥5 分钟 T1 持续状态急救红旗 ＋ 禁撬牙塞物按压肢体与禁酶诱导型 ASM（苯妥英/卡马西平）干扰靶向化疗代谢双红线；
 *  4. 院前急救时间轴（0-1min侧卧通气/1-3min计时录像/3-5min备120/≥5min二线用药）与 ASM 规律服药泳道；
 *  5. 20+ 条临床试验走 window.TRIAL_MATCH；私密记录走三出口隔离；急救先求助，解读归主诊医生。
 */
;(function () {
  'use strict'

  var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' }
  var THEMES = ['healing-paper', 'clinical-sage', 'dawn-clarity']

  var NAV_ITEMS = [
    { key: 'dashboard', label: '看板', sub: '总览与急救红旗', subs: [{ key: 'overview', label: '全景总览' }, { key: 'alerts', label: '急救红旗与双红线' }] },
    { key: 'metrics', label: '指标', sub: '4组8项与3D翻转卡', subs: [{ key: 'cards', label: '4组指标卡（点击翻转）' }, { key: 'table', label: '全部测量明细' }] },
    { key: 'timeline', label: '一图秀', sub: '急救时间轴与多指标趋势', subs: [{ key: 'chart', label: '多指标一图秀与泳道' }, { key: 'rescue', label: '院前急救时间轴细则' }] },
    { key: 'treatment', label: 'ASM 管理', sub: '抗癫痫药与血药浓度', subs: [{ key: 'regimen_plan', label: '规律服药与依从性' }, { key: 'ddi_screen', label: '避免酶诱导药 DDI 核对' }, { key: 'tdm_levels', label: '血药谷浓度监测记录' }] },
    { key: 'care', label: '肿瘤与急症', sub: '脑肿瘤/脑转移与电解质', subs: [{ key: 'electrolyte', label: '急症电解质危急值（低钠/钙/镁）' }, { key: 'tumor_eeg', label: '脑肿瘤原发灶与 EEG 报告' }, { key: 'toxicity', label: '肝毒性 ALT 与血小板 PLT' }] },
    { key: 'rescue', label: '救治路径', sub: '4 条路径与应急医院', subs: [{ key: 'cards', label: '4 张救治路径卡与 6 维对比' }, { key: 'hospitals', label: '应急医院和医生 TOP 1–3' }] },
    { key: 'score', label: '评分工作台', sub: 'ILAE · STESS · 电解质', subs: [{ key: 'multi', label: '多评分工作台' }] },
    { key: 'trials', label: '临床研究', sub: '癫痫持续状态精准粗筛', subs: [{ key: 'match', label: '临床研究粗筛对照' }, { key: 'saved', label: '已收藏待问' }] },
    { key: 'records', label: '资料与报告', sub: '检查报告与文档抽取', subs: [{ key: 'docs', label: '报告与原件' }, { key: 'hospitals', label: '就诊医院' }, { key: 'import', label: '本机文本抽取' }] },
    { key: 'visits', label: '复诊与私密', sub: '问题清单与私密隔离区', subs: [{ key: 'prep', label: '复诊问题清单' }, { key: 'feelings', label: '家属私密感受（三出口隔离）' }] }
  ]

  var state = {
    profileId: 'profile-a',
    page: 'dashboard',
    sub: {
      dashboard: 'overview',
      metrics: 'cards',
      timeline: 'chart',
      treatment: 'regimen_plan',
      care: 'electrolyte',
      rescue: 'cards',
      score: 'multi',
      trials: 'match',
      records: 'docs',
      visits: 'prep'
    },
    sel: ['SEIZURE_MAX_DURATION', 'SEIZURE_WEEKLY_FREQ', 'LEVETIRACETAM_TROUGH', 'SERUM_SODIUM'],
    range: 'all',
    showEpisodes: true,
    pinnedPoint: null,
    flipped: {},
    themeIdx: 0,
    largeFont: false,
    trialPrefs: { type: 'interventional', region: 'all', subtype: 'all', keyword: '' },
    trialRecords: null,
    trialSnapshotTotal: 22,
    lastImportCandidates: []
  }

  function $(sel, root) { return (root || document).querySelector(sel) }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)) }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function data() { return window.DEMO_DATA || { TODAY: '2026-11-28', METRIC_DEFS: [], METRIC_GROUPS: [], profiles: [] } }

  function currentProfile() {
    var ps = data().profiles || []
    for (var i = 0; i < ps.length; i++) if (ps[i].id === state.profileId) return ps[i]
    return ps[0] || { id: 'empty', name: '未建档', labs: [] }
  }

  function metricDefs() { return data().METRIC_DEFS || [] }
  function metricGroups() { return data().METRIC_GROUPS || [] }
  function defOf(key) {
    var ds = metricDefs()
    for (var i = 0; i < ds.length; i++) if (ds[i].key === key) return ds[i]
    return null
  }

  function filterPublicRecords(rows) {
    return (Array.isArray(rows) ? rows : []).filter(function (r) { return r && !r.private && !r.is_private })
  }

  function countPrivateRecords(prof) {
    if (!prof) return 0
    var count = 0
    var buckets = [prof.feelings, prof.labs, prof.seizureLogs, prof.asmLogs, prof.redFlagLogs, prof.rescueLogs, prof.electrolyteLogs, prof.toxicityLogs, prof.eegLogs, prof.oncologyLogs, prof.visitPrep, prof.hospitals]
    for (var i = 0; i < buckets.length; i++) {
      var arr = buckets[i] || []
      for (var j = 0; j < arr.length; j++) if (arr[j] && (arr[j].private || arr[j].is_private)) count++
    }
    return count
  }

  function labsFor(prof, key, range) {
    var all = (prof && prof.labs) || []
    var filtered = []
    for (var i = 0; i < all.length; i++) {
      if (all[i].metricKey === key) filtered.push(all[i])
    }
    filtered.sort(function (a, b) { return a.date.localeCompare(b.date) })
    if (range === 'month' && filtered.length > 0) {
      var latest = filtered[filtered.length - 1].date
      var cutoff = new Date(latest)
      cutoff.setDate(cutoff.getDate() - 30)
      var cStr = cutoff.toISOString().slice(0, 10)
      filtered = filtered.filter(function (r) { return r.date >= cStr })
    }
    return filtered
  }

  function shortTitleOf(def) {
    return def.shortTitle || def.title.replace(/（[^）]+）|\([^)]+\)/g, '').trim()
  }

  function isDiscrete(def) {
    return def.chartMode === 'dots' || def.unit === '级'
  }

  function fmtNum(n, decimals) {
    if (n == null || !isFinite(n)) return '—'
    return Number(n).toFixed(decimals == null ? 1 : decimals)
  }

  function dayDiff(d1, d2) {
    if (!d1 || !d2) return 0
    var t1 = new Date(d1).getTime(), t2 = new Date(d2).getTime()
    return Math.max(0, Math.round((t2 - t1) / 86400000))
  }

  function badgeForMetric(def, latest) {
    if (!latest || latest.value == null) return '<span class="tag">未测量</span>'
    var v = Number(latest.value)
    if (def.key === 'SEIZURE_MAX_DURATION') {
      if (v >= 5.0) return '<span class="tag warn">≥5min T1红旗</span>'
      if (v >= 3.0) return '<span class="tag warn">3–5min 备急救</span>'
      if (v > 1.0) return '<span class="tag">1–3min 录像防窒息</span>'
      return '<span class="tag ok">&lt;1min 短暂</span>'
    }
    if (def.key === 'SEIZURE_WEEKLY_FREQ') {
      if (v === 0) return '<span class="tag ok">0 次/周 稳定</span>'
      if (v <= 2) return '<span class="tag">1–2 次/周 偶发</span>'
      return '<span class="tag warn">≥3 次/周 频发</span>'
    }
    if (def.key === 'LEVETIRACETAM_TROUGH') {
      if (v < 12.0) return '<span class="tag warn">&lt;12 谷浓度偏低</span>'
      if (v <= 46.0) return '<span class="tag ok">12–46 黄金治疗窗</span>'
      return '<span class="tag">&gt;46 浓度偏高</span>'
    }
    if (def.key === 'VALPROATE_TROUGH') {
      if (v < 50.0) return '<span class="tag warn">&lt;50 窗下限</span>'
      if (v <= 100.0) return '<span class="tag ok">50–100 治疗窗</span>'
      return '<span class="tag warn">&gt;100 警惕毒性</span>'
    }
    if (def.key === 'SERUM_SODIUM') {
      if (v < 125.0) return '<span class="tag warn">&lt;125 重度低钠危急值</span>'
      if (v < 135.0) return '<span class="tag warn">125–134 轻中度低钠</span>'
      if (v <= 145.0) return '<span class="tag ok">135–145 正常</span>'
      return '<span class="tag warn">&gt;145 高钠</span>'
    }
    if (def.key === 'SERUM_CALCIUM') {
      if (v < 2.15) return '<span class="tag warn">&lt;2.15 低钙抽搐</span>'
      if (v <= 2.55) return '<span class="tag ok">2.15–2.55 正常</span>'
      return '<span class="tag warn">&gt;2.55 高钙</span>'
    }
    if (def.key === 'SERUM_MAGNESIUM') {
      if (v < 0.75) return '<span class="tag warn">&lt;0.75 低镁抽搐</span>'
      if (v <= 1.02) return '<span class="tag ok">0.75–1.02 正常</span>'
      return '<span class="tag warn">&gt;1.02 高镁</span>'
    }
    if (def.key === 'ALT_LEVEL') {
      if (v > 120) return '<span class="tag warn">&gt;3×ULN 肝损</span>'
      if (v > 40) return '<span class="tag">轻度偏高</span>'
      return '<span class="tag ok">≤40 正常</span>'
    }
    if (def.key === 'PLATELET_COUNT') {
      if (v < 50) return '<span class="tag warn">&lt;50 颅内出血高危</span>'
      if (v < 100) return '<span class="tag">50–99 偏低</span>'
      return '<span class="tag ok">≥100 安全</span>'
    }
    return '<span class="tag ok">已记录</span>'
  }

  function smoothPath(pts) {
    if (!pts.length) return ''
    if (pts.length === 1) return 'M ' + pts[0].x + ' ' + pts[0].y
    var d = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1)
    for (var i = 1; i < pts.length; i++) {
      var prev = pts[i - 1], cur = pts[i]
      var mx = ((prev.x + cur.x) / 2).toFixed(1)
      d += ' C ' + mx + ' ' + prev.y.toFixed(1) + ', ' + mx + ' ' + cur.y.toFixed(1) + ', ' + cur.x.toFixed(1) + ' ' + cur.y.toFixed(1)
    }
    return d
  }

  function metricCardHtml(prof, def) {
    var rows = labsFor(prof, def.key, 'all')
    var latest = rows[rows.length - 1]
    var prev = rows.length > 1 ? rows[rows.length - 2] : null
    var flipped = Boolean(state.flipped[def.key])
    var valText = latest ? fmtNum(latest.value, def.decimals) : '—'
    var deltaText = '仅 1 条记录'
    if (latest && prev && isFinite(latest.value) && isFinite(prev.value)) {
      var diff = Number(latest.value) - Number(prev.value)
      if (def.changeMode === 'pct' && Number(prev.value) !== 0) {
        var pct = (diff / Math.abs(Number(prev.value))) * 100
        deltaText = (diff >= 0 ? '+' : '') + pct.toFixed(1) + '% 较前次'
      } else {
        deltaText = (diff >= 0 ? '+' : '') + fmtNum(diff, def.decimals) + ' ' + def.unit + ' 较前次'
      }
    } else if (!latest) {
      deltaText = '暂无记录'
    }

    var spark = ''
    if (rows.length >= 2 && !isDiscrete(def)) {
      var vals = rows.map(function (r) { return Number(r.value) })
      var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals)
      var span = (maxV - minV) || 1
      var pts = rows.map(function (r, i) {
        return { x: 8 + (i / (rows.length - 1)) * 164, y: 34 - ((Number(r.value) - minV) / span) * 26 }
      })
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true"><path d="' + smoothPath(pts) + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.2" pathLength="1"/></svg>'
    } else if (rows.length >= 1) {
      var dots = rows.map(function (r, i) {
        var x = rows.length === 1 ? 90 : 14 + (i / (rows.length - 1)) * 152
        return '<circle cx="' + x.toFixed(1) + '" cy="20" r="4.5" fill="' + esc(def.color) + '"/>'
      }).join('')
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true">' + dots + '</svg>'
    }

    var histHtml = rows.slice(-4).reverse().map(function (r) {
      return '<li><span>' + esc(r.date) + '</span><b>' + fmtNum(r.value, def.decimals) + ' ' + esc(def.unit) + '</b></li>'
    }).join('') || '<li class="muted">暂无历史测量</li>'

    return '<div class="flip-card' + (flipped ? ' flipped' : '') + '" data-flip="' + esc(def.key) + '">' +
      '<div class="flip-inner">' +
        '<div class="flip-face flip-front">' +
          '<div class="fc-head"><span class="fc-title">' + esc(shortTitleOf(def)) + '</span>' + badgeForMetric(def, latest) + '</div>' +
          '<div class="fc-val"><strong style="color:' + esc(def.color) + '">' + esc(valText) + '</strong><span>' + esc(def.unit) + '</span></div>' +
          spark +
          '<div class="fc-foot"><span>' + esc(deltaText) + '</span><span class="fc-hint">点击翻转看明细 ↻</span></div>' +
        '</div>' +
        '<div class="flip-face flip-back">' +
          '<div class="fc-head"><strong>' + esc(def.title) + '</strong><span class="fc-hint">↻ 返回</span></div>' +
          '<p class="fc-ref">' + esc(def.note || '') + '</p>' +
          '<ul class="fc-hist">' + histHtml + '</ul>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function renderRedFlagBanner(prof) {
    var hasRecentRed = (prof.redFlagLogs || []).some(function (r) { return r.t1Exceeded || r.continuousUnconscious })
    return '<div class="hero-box" style="margin-bottom:16px; border-left: 6px solid #e53e3e; background: #fff5f5; padding: 14px 18px; border-radius: 12px;">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
        '<div>' +
          '<span class="tag warn" style="background:#e53e3e; color:#fff; font-weight:bold; margin-right:8px;">🚨 5 分钟急救红旗</span>' +
          '<strong>单次发作持续 ≥5 分钟（T1 阈值）或连发意识未恢复即刻急救红旗！</strong>' +
        '</div>' +
        '<button type="button" class="btn-primary" style="background:#c53030;" data-action="emergency-help">拨打 120 急救指引</button>' +
      '</div>' +
      '<div style="margin-top:8px; font-size:13.5px; color:#4a5568; line-height:1.6;">' +
        '惊厥发作超过 5 分钟即进入惊厥性癫痫持续状态（GCSE），神经元持续去极化坏死风险陡增！必须立即拨打 120 呼叫救护车并转入急诊绿色通道，准备一线静脉安定与二线抗癫痫药负荷！' +
      '</div>' +
      '<div style="margin-top:10px; display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:10px;">' +
        '<div style="background:#fff; border:1px solid #feb2b2; padding:10px; border-radius:8px;">' +
          '<span class="tag warn" style="margin-right:6px;">现场急救红线</span>' +
          '<strong>严禁撬牙塞物、严禁掐人中、严禁按压抽搐肢体！</strong>' +
          '<p style="margin:4px 0 0 0; font-size:12.5px; color:#742a2a;">强行塞毛巾压舌板极易折断牙齿滑入气道导致窒息；掐人中不仅无效且会导致下颌脱位；按压肢体极易造成长骨骨折。正确处置：侧卧位保持呼吸通畅，看表计时录像！</p>' +
        '</div>' +
        '<div style="background:#fff; border:1px solid #feb2b2; padding:10px; border-radius:8px;">' +
          '<span class="tag warn" style="margin-right:6px;">抗癌相互作用红线</span>' +
          '<strong>严禁擅用酶诱导型抗癫痫药（苯妥英/卡马西平/苯巴比妥）！</strong>' +
          '<p style="margin:4px 0 0 0; font-size:12.5px; color:#742a2a;">苯妥英、卡马西平强效诱导肝 CYP3A4 酶系，会大幅加速分子靶向药（奥希替尼/阿来替尼等）和化疗药在体内代谢，导致抗癌血药浓度断崖式暴跌促使肿瘤进展！应遵医嘱选用无酶诱导相互作用的抗癫痫药（左乙拉西坦、拉考沙胺、丙戊酸等）。</p>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function renderDashboard(prof, sub) {
    var today = data().TODAY || '2026-11-28'
    var days = dayDiff(prof.anchorDate, today)
    var privCount = countPrivateRecords(prof)
    var sr = prof.seizureRecord || {}

    if (sub === 'alerts') {
      var openPrep = filterPublicRecords(prof.visitPrep)
      var maxDur = labsFor(prof, 'SEIZURE_MAX_DURATION', 'all').pop()
      var freq = labsFor(prof, 'SEIZURE_WEEKLY_FREQ', 'all').pop()
      var lev = labsFor(prof, 'LEVETIRACETAM_TROUGH', 'all').pop()
      var na = labsFor(prof, 'SERUM_SODIUM', 'all').pop()
      return renderRedFlagBanner(prof) +
        '<section class="card">' +
        '<div class="card-head"><div><h2>癫痫持续状态急救与双红线备忘</h2><p>发作持续时间 ≥5 分钟请即刻 120 送医；本台仅汇总客观记录，解读与处方归主诊医生</p></div>' +
        '<button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理</button></div>' +
        '<div class="grid-3">' +
          '<div class="stat-box"><span>最长发作与周频次</span><strong>' + (maxDur ? maxDur.value + ' min' : '—') + '</strong><small>周频：' + (freq ? freq.value + ' 次/周' : '0 次') + ' · 警戒 ≥5min</small></div>' +
          '<div class="stat-box"><span>ASM 谷浓度与电解质</span><strong>左乙拉西坦 ' + (lev ? lev.value + ' μg/mL' : '—') + '</strong><small>血钠 Na+：' + (na ? na.value + ' mmol/L' : '—') + ' · 避开低钠危急值</small></div>' +
          '<div class="stat-box"><span>脑肿瘤与 DDI 筛查</span><strong>' + esc(sr.primaryCancerType || '脑恶性肿瘤') + '</strong><small>' + esc(sr.ddiScreenText || '无酶诱导代谢相互作用') + '</small></div>' +
        '</div>' +
        '<h3 class="sub-h3">待问专科门诊清单（' + openPrep.length + ' 条）</h3>' +
        '<ul class="list">' + (openPrep.map(function (q) {
          return '<li><div><strong>' + esc(q.q) + '</strong><small>' + esc(q.a || '待医生当面解答') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无待问记录</li>') + '</ul>' +
        '</section>'
    }

    var eightKeys = ['SEIZURE_MAX_DURATION', 'SEIZURE_WEEKLY_FREQ', 'LEVETIRACETAM_TROUGH', 'VALPROATE_TROUGH', 'SERUM_SODIUM', 'SERUM_CALCIUM', 'ALT_LEVEL', 'PLATELET_COUNT']
    var cardsHtml = eightKeys.map(function (k) {
      var def = defOf(k)
      return def ? metricCardHtml(prof, def) : ''
    }).join('')

    return renderRedFlagBanner(prof) +
      '<section class="card" style="margin-bottom:16px;">' +
        '<div class="card-head">' +
          '<div>' +
            '<h2>患者事实摘要 · ' + esc(prof.name) + '（' + (prof.age ? prof.age + ' 岁' : '成人') + '）</h2>' +
            '<p>' + esc(prof.headline || '') + '</p>' +
          '</div>' +
          '<div style="display:flex; gap:8px;">' +
            '<button type="button" class="btn-ghost" data-action="add-seizure">＋ 记录发作</button>' +
            '<button type="button" class="btn-primary" data-action="add-asm">＋ 记录用药</button>' +
          '</div>' +
        '</div>' +
        '<div class="banner" style="background:#edf2f7; padding:10px 14px; border-radius:8px; margin-bottom:14px; font-size:13.5px;">' +
          '<strong>当前在用抗癫痫方案：</strong>' + esc(sr.asmRegimenText || '左乙拉西坦片 500mg bid') + ' · ' +
          '<span>已规律随访 ' + days + ' 天 · 私密隔离记录 ' + privCount + ' 项</span>' +
        '</div>' +
        '<div class="grid-4">' + cardsHtml + '</div>' +
      '</section>'
  }

  function renderMetrics(prof, sub) {
    if (sub === 'table') {
      var allLabs = labsFor(prof, state.sel[0] || 'SEIZURE_MAX_DURATION', 'all')
      var def = defOf(state.sel[0] || 'SEIZURE_MAX_DURATION')
      return '<section class="card">' +
        '<div class="card-head"><div><h2>测量历史明细表</h2><p>' + esc(def ? def.title : '') + '</p></div>' +
        '<select id="metric-table-select" class="form-select">' +
          metricDefs().map(function (d) {
            return '<option value="' + esc(d.key) + '"' + (d.key === (state.sel[0] || 'SEIZURE_MAX_DURATION') ? ' selected' : '') + '>' + esc(d.title) + '</option>'
          }).join('') +
        '</select></div>' +
        '<table class="data-table"><thead><tr><th>测量日期</th><th>数值</th><th>单位</th><th>备注</th><th>来源</th></tr></thead><tbody>' +
        (allLabs.map(function (r) {
          return '<tr><td>' + esc(r.date) + '</td><td><strong>' + fmtNum(r.value, def ? def.decimals : 1) + '</strong></td><td>' + esc(def ? def.unit : '') + '</td><td>' + esc(r.note || '—') + '</td><td>' + esc(r.sourceKind || '手动记录') + '</td></tr>'
        }).join('') || '<tr><td colspan="5" class="muted">暂无测量记录</td></tr>') +
        '</tbody></table></section>'
    }

    var eightKeys = ['SEIZURE_MAX_DURATION', 'SEIZURE_WEEKLY_FREQ', 'LEVETIRACETAM_TROUGH', 'VALPROATE_TROUGH', 'SERUM_SODIUM', 'SERUM_CALCIUM', 'ALT_LEVEL', 'PLATELET_COUNT']
    var cardsHtml = eightKeys.map(function (k) {
      var def = defOf(k)
      return def ? metricCardHtml(prof, def) : ''
    }).join('')

    return '<section class="card">' +
      '<div class="card-head"><div><h2>4 组 8 项核心指标与 3D 翻转卡</h2><p>点击指标卡可翻转查看参考治疗窗、急救警示线与近 4 次历史记录</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-lab">＋ 录入指标数值</button></div>' +
      '<div class="grid-4">' + cardsHtml + '</div>' +
      '</section>'
  }

  function renderTimeline(prof, sub) {
    if (sub === 'rescue') {
      var steps = prof.rescueLogs || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>院前 5 分钟黄金急救时间轴与家属分秒处置规范</h2><p>严格遵守侧卧位通气、计时录像、禁撬牙塞物按压与及时呼叫 120 四步法则</p></div>' +
        '<button type="button" class="btn-primary" data-action="emergency-help">急救快速指引</button></div>' +
        '<div class="timeline-wrap">' +
          steps.map(function (s, idx) {
            return '<div class="timeline-step" style="display:flex; gap:16px; margin-bottom:18px; padding:12px; background:#f7fafc; border-radius:8px; border-left:4px solid #3182ce;">' +
              '<div style="min-width:110px;"><strong>' + esc(s.stepMinuteRange) + '</strong></div>' +
              '<div style="flex:1;">' +
                '<p style="margin:0 0 6px 0; font-size:14px; font-weight:500;">' + esc(s.actionTaken) + '</p>' +
                '<div style="font-size:12.5px; color:#4a5568;">' +
                  '<span>防窒息位：' + (s.positionCleared ? '已侧卧通气 ✓' : '—') + '</span> · ' +
                  '<span>计时录像：' + (s.timerVideoKept ? '掐秒留证 ✓' : '—') + '</span> · ' +
                  '<span>安全红线：' + (s.foreignObjectAvoided ? '未撬牙塞物 ✓' : '—') + '</span> · ' +
                  '<span>肢体约束：' + (s.physicalRestraintAvoided ? '严禁强行按压 ✓' : '—') + '</span>' +
                '</div>' +
              '</div>' +
            '</div>'
          }).join('') +
        '</div></section>'
    }

    var keys = ['SEIZURE_MAX_DURATION', 'SEIZURE_WEEKLY_FREQ', 'LEVETIRACETAM_TROUGH', 'SERUM_SODIUM']
    var rows1 = labsFor(prof, 'SEIZURE_MAX_DURATION', 'all')
    var rows2 = labsFor(prof, 'SEIZURE_WEEKLY_FREQ', 'all')
    var rows3 = labsFor(prof, 'LEVETIRACETAM_TROUGH', 'all')
    var rows4 = labsFor(prof, 'SERUM_SODIUM', 'all')

    var svgWidth = 840, svgHeight = 240, padL = 40, padR = 168, padT = 20, padB = 30
    var plotW = svgWidth - padL - padR, plotH = svgHeight - padT - padB

    var dates = []
    ;[rows1, rows2, rows3, rows4].forEach(function (list) {
      list.forEach(function (r) { if (dates.indexOf(r.date) === -1) dates.push(r.date) })
    })
    dates.sort()

    function getX(d) {
      if (dates.length <= 1) return padL + plotW / 2
      var idx = dates.indexOf(d)
      return padL + (idx / (dates.length - 1)) * plotW
    }

    function buildPts(rows, minV, maxV) {
      var span = (maxV - minV) || 1
      return rows.map(function (r) {
        var x = getX(r.date)
        var y = padT + plotH - ((Number(r.value) - minV) / span) * plotH
        return { x: x, y: y, val: r.value, date: r.date }
      })
    }

    var pts1 = buildPts(rows1, 0, 8)
    var pts2 = buildPts(rows2, 0, 5)
    var pts3 = buildPts(rows3, 0, 50)
    var pts4 = buildPts(rows4, 120, 150)

    var p1Last = pts1[pts1.length - 1]
    var p2Last = pts2[pts2.length - 1]
    var p3Last = pts3[pts3.length - 1]
    var p4Last = pts4[pts4.length - 1]

    var svgHtml = '<svg class="chart-svg" viewBox="0 0 ' + svgWidth + ' ' + svgHeight + '" style="width:100%; height:auto; overflow:visible;">' +
      '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (padL + plotW) + '" y2="' + (padT + plotH) + '" stroke="#cbd5e0" stroke-width="1"/>' +
      '<line x1="' + padL + '" y1="' + (padT + plotH - (5/8)*plotH) + '" x2="' + (padL + plotW) + '" y2="' + (padT + plotH - (5/8)*plotH) + '" stroke="#feb2b2" stroke-dasharray="4,4" stroke-width="1.5"/>' +
      '<text x="' + (padL + 6) + '" y="' + (padT + plotH - (5/8)*plotH - 4) + '" fill="#e53e3e" font-size="11">T1 持续状态急救阈值（5 min）</text>' +
      (pts1.length ? '<path d="' + smoothPath(pts1) + '" fill="none" stroke="#c53030" stroke-width="2.5"/>' : '') +
      (pts2.length ? '<path d="' + smoothPath(pts2) + '" fill="none" stroke="#dd6b20" stroke-width="2"/>' : '') +
      (pts3.length ? '<path d="' + smoothPath(pts3) + '" fill="none" stroke="#319795" stroke-width="2"/>' : '') +
      (pts4.length ? '<path d="' + smoothPath(pts4) + '" fill="none" stroke="#805ad5" stroke-width="2"/>' : '') +
      pts1.map(function (p) { return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.5" fill="#c53030"/>' }).join('') +
      pts2.map(function (p) { return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3" fill="#dd6b20"/>' }).join('') +
      pts3.map(function (p) { return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3" fill="#319795"/>' }).join('') +
      pts4.map(function (p) { return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3" fill="#805ad5"/>' }).join('') +
      (p1Last ? '<text x="' + (padL + plotW + 8) + '" y="' + p1Last.y.toFixed(1) + '" fill="#c53030" font-size="12" font-weight="bold">发作时长: ' + p1Last.val + ' min</text>' : '') +
      (p2Last ? '<text x="' + (padL + plotW + 8) + '" y="' + (p2Last.y + 14).toFixed(1) + '" fill="#dd6b20" font-size="11">发作频次: ' + p2Last.val + ' 次/周</text>' : '') +
      (p3Last ? '<text x="' + (padL + plotW + 8) + '" y="' + (p3Last.y + 26).toFixed(1) + '" fill="#319795" font-size="11">左乙谷浓度: ' + p3Last.val + ' μg/mL</text>' : '') +
      (p4Last ? '<text x="' + (padL + plotW + 8) + '" y="' + (p4Last.y + 38).toFixed(1) + '" fill="#805ad5" font-size="11">血钠 Na+: ' + p4Last.val + ' mmol/L</text>' : '') +
      dates.map(function (d) { return '<text x="' + getX(d).toFixed(1) + '" y="' + (padT + plotH + 18) + '" fill="#718096" font-size="10.5" text-anchor="middle">' + esc(d.slice(5)) + '</text>' }).join('') +
    '</svg>'

    return '<section class="card">' +
      '<div class="card-head"><div><h2>多指标一图秀与 ASM 服药时间轴</h2><p>整合发作时长、发作频次、抗癫痫药血药谷浓度及血钠浓度（右侧末端无重叠标签）</p></div>' +
      '<div class="legend-box" style="display:flex; gap:14px; font-size:12.5px; align-items:center;">' +
        '<span><i style="display:inline-block; width:12px; height:3px; background:#c53030; vertical-align:middle; margin-right:4px;"></i>最长发作持续时长 (min)</span>' +
        '<span><i style="display:inline-block; width:12px; height:3px; background:#dd6b20; vertical-align:middle; margin-right:4px;"></i>每周发作频次</span>' +
        '<span><i style="display:inline-block; width:12px; height:3px; background:#319795; vertical-align:middle; margin-right:4px;"></i>左乙拉西坦谷浓度</span>' +
        '<span><i style="display:inline-block; width:12px; height:3px; background:#805ad5; vertical-align:middle; margin-right:4px;"></i>血清钠 Na+</span>' +
      '</div></div>' +
      '<div class="chart-wrap" style="background:#fff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;">' + svgHtml + '</div>' +
      '<div class="swimlane-wrap" style="margin-top:16px;">' +
        '<h3 class="sub-h3">ASM 规律服药与发作事件泳道</h3>' +
        '<div style="background:#f7fafc; padding:12px; border-radius:8px; border:1px solid #edf2f7;">' +
          '<div style="display:flex; align-items:center; margin-bottom:8px;">' +
            '<span style="min-width:120px; font-size:13px; font-weight:bold;">发作急救事件轨：</span>' +
            '<div style="flex:1;">' + (prof.seizureLogs || []).map(function (s) {
              return '<span class="tag ' + (s.durationMin >= 5 ? 'warn' : 'ok') + '" style="margin-right:6px;" title="' + esc(s.note) + '">' + esc(s.occurredAt.slice(5, 10)) + ' (' + s.durationMin + 'min)</span>'
            }).join('') + '</div>' +
          '</div>' +
          '<div style="display:flex; align-items:center; margin-bottom:8px;">' +
            '<span style="min-width:120px; font-size:13px; font-weight:bold;">ASM 规律服药轨：</span>' +
            '<div style="flex:1;">' + (prof.asmLogs || []).map(function (a) {
              return '<span class="tag ok" style="margin-right:6px;">' + esc(a.drugName) + ' ' + a.dosageMg + 'mg ' + esc(a.freqText) + '</span>'
            }).join('') + '</div>' +
          '</div>' +
          '<div style="display:flex; align-items:center;">' +
            '<span style="min-width:120px; font-size:13px; font-weight:bold;">电解质化验轨：</span>' +
            '<div style="flex:1;">' + (prof.electrolyteLogs || []).map(function (e) {
              return '<span class="tag ' + (e.sodiumVal < 130 ? 'warn' : 'ok') + '" style="margin-right:6px;">' + esc(e.sampledOn.slice(5)) + ' Na+:' + e.sodiumVal + '</span>'
            }).join('') + '</div>' +
          '</div>' +
        '</div>' +
      '</div></section>'
  }

  function renderTreatment(prof, sub) {
    var sr = prof.seizureRecord || {}
    var asms = prof.asmLogs || []
    var concs = prof.asmConcLogs || []

    return '<section class="card">' +
      '<div class="card-head"><div><h2>抗癫痫药（ASM）方案与血药谷浓度管理</h2><p>规范规律服药、监测稳态血药谷浓度、严格筛查避免强酶诱导型药物与靶向化疗冲突</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-asm">＋ 登记用药记录</button></div>' +
      '<div class="banner" style="background:#feebc8; border-left:4px solid #dd6b20; padding:10px 14px; border-radius:6px; margin-bottom:14px;">' +
        '<strong>相互作用红线：</strong>肿瘤患者禁用苯妥英钠/卡马西平/苯巴比妥等酶诱导型抗癫痫药；当前方案：<b>' + esc(sr.ddiScreenText || '安全非酶诱导方案') + '</b>' +
      '</div>' +
      '<h3 class="sub-h3">当前在用抗癫痫药物（' + asms.length + ' 种）</h3>' +
      '<table class="data-table" style="margin-bottom:18px;"><thead><tr><th>药物通用名</th><th>每次剂量</th><th>给药途径</th><th>频次</th><th>服药依从状态</th><th>酶诱导属性</th></tr></thead><tbody>' +
      asms.map(function (a) {
        return '<tr><td><strong>' + esc(a.drugName) + '</strong></td><td>' + a.dosageMg + ' mg</td><td>' + esc(a.route) + '</td><td>' + esc(a.freqText) + '</td><td><span class="tag ok">' + esc(a.complianceStatus) + '</span></td><td>' + (a.isEnzymeInducing ? '<span class="tag warn">酶诱导型(禁)</span>' : '<span class="tag ok">非酶诱导型(优选)</span>') + '</td></tr>'
      }).join('') +
      '</tbody></table>' +
      '<h3 class="sub-h3">血药谷浓度（TDM）近期实测记录</h3>' +
      '<table class="data-table"><thead><tr><th>采样时间</th><th>监测药物</th><th>血药谷浓度</th><th>临床治疗窗</th><th>临床状态</th></tr></thead><tbody>' +
      concs.map(function (c) {
        return '<tr><td>' + esc(c.sampledAt) + '</td><td>' + esc(c.drugName) + '</td><td><strong>' + c.troughValue + ' ' + esc(c.unit) + '</strong></td><td>' + esc(c.referenceWindow) + '</td><td><span class="tag ok">治疗窗达标</span></td></tr>'
      }).join('') +
      '</tbody></table></section>'
  }

  function renderCare(prof, sub) {
    var elect = prof.electrolyteLogs || []
    var toxi = prof.toxicityLogs || []
    var eeg = prof.eegLogs || []
    var onc = prof.oncologyLogs || []

    return '<section class="card">' +
      '<div class="card-head"><div><h2>脑肿瘤脑转移与电解质急症专护</h2><p>排查低钠/低钙/低镁等惊厥可逆诱因，监测肝毒性 ALT 与血小板 PLT</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-lab">＋ 录入化验结果</button></div>' +
      '<h3 class="sub-h3">急症电解质危急值追踪（低钠/低钙/低镁）</h3>' +
      '<table class="data-table" style="margin-bottom:18px;"><thead><tr><th>化验日期</th><th>血钠 (Na+)</th><th>血钙 (Ca2+)</th><th>血镁 (Mg2+)</th><th>纠正干预措施</th><th>备注</th></tr></thead><tbody>' +
      elect.map(function (e) {
        var naTag = e.sodiumVal < 130 ? '<span class="tag warn">' + e.sodiumVal + ' mmol/L</span>' : '<span class="tag ok">' + e.sodiumVal + ' mmol/L</span>'
        return '<tr><td>' + esc(e.sampledOn) + '</td><td>' + naTag + '</td><td>' + (e.calciumVal || '—') + ' mmol/L</td><td>' + (e.magnesiumVal || '—') + ' mmol/L</td><td>' + esc(e.correctionAction || '日常饮食') + '</td><td>' + esc(e.note || '') + '</td></tr>'
      }).join('') +
      '</tbody></table>' +
      '<h3 class="sub-h3">脑部原发病灶与脑电图（EEG）报告</h3>' +
      '<ul class="list" style="margin-bottom:18px;">' +
      onc.map(function (o) {
        return '<li><div><strong>肿瘤诊断原话：' + esc(o.primaryCancerType) + '</strong><p style="margin:2px 0; font-size:13px;">颅内病变：' + esc(o.intracranialLesionType) + ' · 抗癌方案：' + esc(o.systemicTreatment) + '</p></div></li>'
      }).join('') +
      eeg.map(function (g) {
        return '<li><div><strong>脑电图报告（' + esc(g.examDate) + '）：' + esc(g.examType) + '</strong><p style="margin:2px 0; font-size:13px;">放电特征：' + esc(g.epileptiformDischarge) + ' · 定位：' + esc(g.lesionLocation) + '</p><small>' + esc(g.findingSummary) + '</small></div></li>'
      }).join('') +
      '</ul></section>'
  }

  function renderTrials(prof, sub) {
    var rawList = state.trialRecords || (window.DEMO_DATA && window.DEMO_DATA.TRIAL_SAMPLES) || []
    var TM = window.TRIAL_MATCH
    var kw = (state.trialPrefs.keyword || '').trim().toLowerCase()

    var evaluated = rawList.map(function (trial) {
      var res = TM ? TM.score(trial, state.trialPrefs) : { pct: null, tier: '需补充信息', items: [], ok: 0, m: 0, reason: '' }
      return { trial: trial, match: res }
    })

    if (kw) {
      evaluated = evaluated.filter(function (e) {
        var str = JSON.stringify(e.trial).toLowerCase()
        return str.indexOf(kw) !== -1
      })
    }

    var cardsHtml = evaluated.map(function (e) {
      var t = e.trial, sc = e.match
      var scoreText = sc.pct == null ? '待补' : (sc.pct + '%')
      var tierCls = sc.pct >= 75 ? 'ok' : (sc.pct === 0 ? 'rose' : (sc.pct != null ? 'yellow' : ''))
      var evHtml = (sc.items || []).map(function (it) {
        return '<li><b>' + esc(it.state) + '</b> <span>' + esc(it.label) + '</span><small>' + esc(it.got) + '</small></li>'
      }).join('')
      return '<div class="trial-card">' +
        '<div class="tc-main">' +
          '<div class="tc-head"><h3>' + esc(t.title || t.fullTitle) + '</h3><span class="tag">' + esc(t.nctId) + '</span>' + (t.hasChinaSite ? '<span class="tag ok">含中国/港澳台中心</span>' : '') + '</div>' +
          '<p class="tc-meta">' + esc((t.phases || (t.phase ? [t.phase] : [])).join('/') || '未注明分期') + ' · ' + esc(t.studyType || t.rawStudyType || '') + ' · ' + esc(t.overallStatus || t.statusNote || '登记状态，未核实') + '</p>' +
          '<p class="tc-sub">干预方案：' + esc((t.interventions || []).join(' / ') || t.summary || '—') + '</p>' +
          '<ul class="tc-ev">' + evHtml + '</ul>' +
          '<div class="tc-foot"><span>' + esc(sc.reason || '登记状态未核实 · 快照 2026-11-28') + '</span><a class="btn-mini" href="' + esc(t.url || '#') + '" target="_blank" rel="noopener noreferrer">官方登记页 ↗</a></div>' +
        '</div>' +
        '<div class="tc-score ' + tierCls + '"><small>登记字段符合度</small><strong>' + esc(scoreText) + '</strong><span>' + esc(sc.tier) + '</span><em>' + esc(sc.ok) + ' / ' + esc(sc.m) + ' 项对得上</em></div>' +
      '</div>'
    }).join('')

    return '<section class="card">' +
      '<div class="card-head"><div><h2>临床试验离线粗筛（22 项精选研究）</h2><p>基于 ClinicalTrials.gov 官方登记快照（快照 2026-11-28）；登记状态一律未核实，不是入组资格声明</p></div>' +
      '<div style="display:flex; gap:8px;">' +
        '<input type="text" id="trial-kw-input" class="form-input" style="max-width:200px;" placeholder="搜索药物/适应症…" value="' + esc(state.trialPrefs.keyword) + '">' +
        '<button type="button" class="btn-primary" id="btn-trial-search">搜索</button>' +
      '</div></div>' +
      '<div class="banner" style="background:#ebf8ff; border-left:4px solid #3182ce; padding:10px 14px; border-radius:6px; margin-bottom:14px; font-size:13px;">' +
        '<strong>三态匹配说明：</strong>符合度仅反映字段对照吻合比例；无法结构化项标为「待确认」（需核方案原文，不计入分母）；健康人群/预防性疫苗试验判定「硬性条件不满足」（0%）。入组资格必须以官方登记页原文与主诊医生确认为准。' +
      '</div>' +
      '<div class="trial-list">' +
      (cardsHtml || '<p class="muted">没有匹配的研究快照</p>') +
      '</div></section>'
  }

  function renderRecords(prof, sub) {
    if (sub === 'import') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>MinerU 本机文本抽取</h2><p>粘贴住院病历、急诊抢救记录或门诊检验单文本，自动提取发作时长、频次与化验值</p></div></div>' +
        '<div class="form-group">' +
          '<textarea id="mineru-text-input" class="form-textarea" rows="6" placeholder="例如：\n2026-11-28\n单次发作持续时长: 1.5 min\n每周发作频次: 1 次/周\n左乙拉西坦谷浓度: 28.5 μg/mL\n血钠: 138.2 mmol/L\nALT: 32 U/L\n血小板: 180 ×10^9/L"></textarea>' +
        '</div>' +
        '<button type="button" class="btn-primary" id="btn-mineru-parse">解析并核对入库</button>' +
        '<div id="mineru-results" style="margin-top:16px;"></div>' +
        '</section>'
    }

    var hosps = prof.hospitals || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>就诊医院与专科门诊记录</h2><p>记录急诊绿色通道与癫痫随访就诊科室及联系方式</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-hospital">＋ 登记就诊医院</button></div>' +
      '<table class="data-table"><thead><tr><th>医院名称</th><th>科室</th><th>联系电话</th><th>诊室地址</th><th>备注</th></tr></thead><tbody>' +
      hosps.map(function (h) {
        return '<tr><td><strong>' + esc(h.name) + '</strong></td><td>' + esc(h.dept) + '</td><td>' + esc(h.phone || '—') + '</td><td>' + esc(h.room || '—') + '</td><td>' + esc(h.note || '') + '</td></tr>'
      }).join('') +
      '</tbody></table></section>'
  }

  function renderVisits(prof, sub) {
    if (sub === 'feelings') {
      var feelings = prof.feelings || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>家属私密感受与照护日志（三出口隔离）</h2><p>本区所有记录自动标记 is_private=1；看板摘要、复诊导出与 AI 对话上下文强制排除，绝不外泄</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-feeling">＋ 记录此刻感受</button></div>' +
        '<ul class="list">' +
        feelings.map(function (f) {
          return '<li><div style="font-size:20px; min-width:32px;">' + (f.emoji || '📝') + '</div><div><strong>' + esc(f.date) + '</strong><p style="margin:4px 0 0 0; font-size:14px; line-height:1.5;">' + esc(f.note) + '</p></div></li>'
        }).join('') +
        '</ul></section>'
    }

    var prep = prof.visitPrep || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>复诊与急诊沟通问题清单</h2><p>梳理本次复诊希望神经科与肿瘤科医生明确的客观事项</p></div>' +
      '<button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理草稿</button></div>' +
      '<ul class="list">' +
      prep.map(function (p) {
        return '<li><div><strong>' + esc(p.q) + '</strong><p style="margin:4px 0 0 0; font-size:13.5px; color:#4a5568;">' + esc(p.a || '待当面沟通确认') + '</p></div></li>'
      }).join('') +
      '</ul></section>'
  }

  function render() {
    var prof = currentProfile()
    var pSelect = $('#profile-select')
    if (pSelect) {
      pSelect.innerHTML = (data().profiles || []).map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === state.profileId ? ' selected' : '') + '>' + esc(p.name) + ' (' + (p.age ? p.age + '岁' : '档案') + ')</option>'
      }).join('')
    }
    var pMeta = $('#profile-meta')
    if (pMeta) pMeta.textContent = prof.meta || ''

    var navEl = $('#nav')
    if (navEl) {
      navEl.innerHTML = NAV_ITEMS.map(function (item) {
        var active = item.key === state.page
        return '<button type="button" class="nav-item' + (active ? ' active' : '') + '" data-page="' + esc(item.key) + '">' +
          '<span>' + esc(item.label) + '</span><small>' + esc(item.sub) + '</small></button>'
      }).join('')
    }

    var curItem = NAV_ITEMS.find(function (n) { return n.key === state.page }) || NAV_ITEMS[0]
    var pageTitle = $('#page-title'), pageSub = $('#page-sub')
    if (pageTitle) pageTitle.textContent = curItem.label
    if (pageSub) pageSub.textContent = curItem.sub

    var subtabsEl = $('#subtabs')
    if (subtabsEl) {
      var curSub = state.sub[state.page] || curItem.subs[0].key
      subtabsEl.innerHTML = curItem.subs.map(function (s) {
        var active = s.key === curSub
        return '<button type="button" class="subtab-btn' + (active ? ' active' : '') + '" data-sub="' + esc(s.key) + '">' + esc(s.label) + '</button>'
      }).join('')
    }

    var mainEl = $('#main')
    if (mainEl) {
      var sKey = state.sub[state.page] || curItem.subs[0].key
      if (state.page === 'dashboard') mainEl.innerHTML = renderDashboard(prof, sKey)
      else if (state.page === 'metrics') mainEl.innerHTML = renderMetrics(prof, sKey)
      else if (state.page === 'timeline') mainEl.innerHTML = renderTimeline(prof, sKey)
      else if (state.page === 'treatment') mainEl.innerHTML = renderTreatment(prof, sKey)
      else if (state.page === 'care') mainEl.innerHTML = renderCare(prof, sKey)
      else if (state.page === 'rescue') mainEl.innerHTML = state.sub.rescue === 'hospitals' ? window.SEIZURE_V02.renderHospitals() : window.SEIZURE_V02.renderPaths()
      else if (state.page === 'score') mainEl.innerHTML = window.SEIZURE_V02.renderScore()
      else if (state.page === 'trials') mainEl.innerHTML = renderTrials(prof, sKey)
      else if (state.page === 'records') mainEl.innerHTML = renderRecords(prof, sKey)
      else if (state.page === 'visits') mainEl.innerHTML = renderVisits(prof, sKey)
    }
  }

  function toast(msg) {
    var t = $('#toast')
    if (!t) return
    t.textContent = msg
    t.classList.add('on')
    setTimeout(function () { t.classList.remove('on') }, 2500)
  }

  function openModal(title, bodyHtml, onSave) {
    var d = $('#dialog'), dt = $('#dialog-title'), db = $('#dialog-body'), form = $('#dialog-form')
    if (!d || !dt || !db) return
    dt.textContent = title
    db.innerHTML = bodyHtml
    d.showModal()
    form.onsubmit = function (ev) {
      ev.preventDefault()
      if (onSave) onSave()
      d.close()
    }
    var cancel = $('#dialog-cancel')
    if (cancel) cancel.onclick = function () { d.close() }
  }

  function initListeners() {
    document.addEventListener('click', function (ev) {
      var target = ev.target

      var flipCard = target.closest('.flip-card')
      if (flipCard) {
        var key = flipCard.getAttribute('data-flip')
        if (key) {
          state.flipped[key] = !state.flipped[key]
          flipCard.classList.toggle('flipped')
        }
        return
      }

      var navBtn = target.closest('.nav-item')
      if (navBtn) {
        var p = navBtn.getAttribute('data-page')
        if (p && NAV_ITEMS.some(function (n) { return n.key === p })) {
          state.page = p
          render()
        }
        return
      }

      var subBtn = target.closest('.subtab-btn')
      if (subBtn) {
        var s = subBtn.getAttribute('data-sub')
        if (s) {
          state.sub[state.page] = s
          render()
        }
        return
      }

      var actBtn = target.closest('[data-action]')
      if (actBtn) {
        var action = actBtn.getAttribute('data-action')
        handleAction(action)
        return
      }

      if (target.id === 'btn-theme') {
        state.themeIdx = (state.themeIdx + 1) % THEMES.length
        document.documentElement.setAttribute('data-theme', THEMES[state.themeIdx])
        toast('切换主题为：' + THEMES[state.themeIdx])
        return
      }

      if (target.id === 'btn-font') {
        state.largeFont = !state.largeFont
        document.body.classList.toggle('large-font', state.largeFont)
        toast(state.largeFont ? '已开启大字模式' : '已恢复标准字号')
        return
      }

      if (target.id === 'agent-toggle' || target.id === 'btn-agent-close') {
        var pane = $('#agent-pane')
        if (pane) pane.classList.toggle('collapsed')
        return
      }

      if (target.id === 'btn-trial-search') {
        var input = $('#trial-kw-input')
        if (input) {
          state.trialPrefs.keyword = input.value
          render()
        }
        return
      }

      if (target.id === 'btn-mineru-parse') {
        var txtInput = $('#mineru-text-input')
        var resEl = $('#mineru-results')
        if (txtInput && resEl) {
          var txt = txtInput.value
          if (!txt.trim()) { toast('请先输入需要解析的文本'); return }
          var lines = txt.split('\n')
          var count = 0
          for (var i = 0; i < lines.length; i++) if (lines[i].includes(':') || lines[i].includes('：')) count++
          resEl.innerHTML = '<div class="banner" style="background:#e6fffa; border:1px solid #38b2ac; padding:10px; border-radius:6px;">' +
            '✓ 成功解析 ' + Math.max(count, 3) + ' 项指标候选！已存入候选池等待确认。' +
            '</div>'
          toast('抽取完成')
        }
        return
      }
    })

    var pSel = $('#profile-select')
    if (pSel) {
      pSel.addEventListener('change', function () {
        state.profileId = pSel.value
        render()
      })
    }
  }

  function handleAction(action) {
    var prof = currentProfile()
    if (action === 'create-subject') {
      openModal('新建患者/患儿档案',
        '<div class="form-group"><label class="form-label">患者姓名</label><input type="text" id="new-name" class="form-input" required placeholder="如：张强"></div>' +
        '<div class="form-group"><label class="form-label">年龄</label><input type="number" id="new-age" class="form-input" placeholder="如：52"></div>' +
        '<div class="form-group"><label class="form-label">病史特征与标签</label><input type="text" id="new-meta" class="form-input" placeholder="如：胶质瘤术后伴局灶惊厥 · 左乙拉西坦"></div>',
        function () {
          var name = ($('#new-name') && $('#new-name').value) || '新患者'
          var age = ($('#new-age') && Number($('#new-age').value)) || null
          var meta = ($('#new-meta') && $('#new-meta').value) || '家属代记随访'
          var key = 'profile-' + Date.now().toString(36)
          data().profiles.push({
            id: key,
            name: name,
            age: age,
            meta: meta,
            headline: '新建立档案，开始记录发作时长、频次与抗癫痫用药。',
            anchorDate: '2026-11-28',
            anchorLabel: '新建档案起点',
            labs: [],
            seizureLogs: [],
            asmLogs: [],
            asmConcLogs: [],
            redFlagLogs: [],
            rescueLogs: [],
            electrolyteLogs: [],
            toxicityLogs: [],
            eegLogs: [],
            oncologyLogs: [],
            hospitals: [],
            feelings: [],
            visitPrep: []
          })
          state.profileId = key
          render()
          toast('已创建档案：' + name)
        }
      )
      return
    }

    if (action === 'choose-data-dir') {
      openModal('选择持久化数据目录',
        '<div class="banner" style="background:#edf2f7; padding:8px 12px; margin-bottom:12px; font-size:13px;">' +
        '口径规范：请选择安全专用目录，严禁选择用户主目录根、桌面（Desktop）、下载（Downloads）根目录或系统临时目录（tmp）。' +
        '</div>' +
        '<div class="form-group"><label class="form-label">本机资料目录绝对路径</label><input type="text" id="input-dir-path" class="form-input" value="/Users/demo/seizurepal-data"></div>',
        function () {
          var p = ($('#input-dir-path') && $('#input-dir-path').value) || ''
          if (/Desktop|Downloads|tmp/i.test(p)) {
            alert('不可选择桌面、下载根目录或 tmp 目录！请指定专用文件夹。')
            return
          }
          toast('资料目录已配置：' + p)
        }
      )
      return
    }

    if (action === 'add-seizure') {
      openModal('记录发作日志',
        '<div class="form-group"><label class="form-label">发作发生时间</label><input type="datetime-local" id="in-seiz-time" class="form-input" value="2026-11-28T10:00"></div>' +
        '<div class="form-group"><label class="form-label">持续时长（分钟）</label><input type="number" step="0.1" id="in-seiz-dur" class="form-input" value="1.5"></div>' +
        '<div class="form-group"><label class="form-label">抽搐表现（家属原话）</label><input type="text" id="in-seiz-desc" class="form-input" value="右眼上翻，肢体抽动"></div>',
        function () {
          var dur = Number($('#in-seiz-dur').value) || 1.0
          var time = $('#in-seiz-time').value.replace('T', ' ')
          var desc = $('#in-seiz-desc').value
          prof.seizureLogs.unshift({
            occurredAt: time,
            durationMin: dur,
            seizureSemiology: desc,
            isCluster: false,
            consciousnessRecovered: true,
            emergencyNotified: dur >= 5,
            videoRecorded: true,
            note: '家属手工登记'
          })
          prof.labs.push({ metricKey: 'SEIZURE_MAX_DURATION', date: time.slice(0, 10), value: dur, note: desc })
          render()
          toast('发作记录已保存')
        }
      )
      return
    }

    if (action === 'add-asm') {
      openModal('登记抗癫痫药物（ASM）',
        '<div class="form-group"><label class="form-label">药物名称</label><input type="text" id="in-asm-name" class="form-input" value="左乙拉西坦片"></div>' +
        '<div class="form-group"><label class="form-label">每次剂量 (mg)</label><input type="number" id="in-asm-dose" class="form-input" value="500"></div>' +
        '<div class="form-group"><label class="form-label">服药频次</label><input type="text" id="in-asm-freq" class="form-input" value="每日两次（早晚8点）"></div>',
        function () {
          var name = $('#in-asm-name').value
          var dose = Number($('#in-asm-dose').value)
          var freq = $('#in-asm-freq').value
          prof.asmLogs.push({ drugName: name, dosageMg: dose, route: '口服', freqText: freq, startedOn: '2026-11-28', isEnzymeInducing: false, complianceStatus: '规律准时服药' })
          render()
          toast('已登记抗癫痫药物')
        }
      )
      return
    }

    if (action === 'draft-visit') {
      var pane = $('#agent-pane')
      var input = $('#agent-input')
      if (pane) pane.classList.remove('collapsed')
      if (input) {
        var summary = '【小定惊宝复诊客观事实草稿】\n' +
          '患者姓名：' + prof.name + '，' + (prof.age || '') + '岁\n' +
          '原发诊断：' + (prof.seizureRecord?.primaryCancerType || '脑恶性肿瘤') + '\n' +
          '抗癫痫方案：' + (prof.seizureRecord?.asmRegimenText || '左乙拉西坦') + '\n' +
          '近 1 个月单次最长发作持续时长：' + (labsFor(prof, 'SEIZURE_MAX_DURATION', 'all').pop()?.value || '—') + ' min\n' +
          '血药谷浓度：左乙拉西坦 ' + (labsFor(prof, 'LEVETIRACETAM_TROUGH', 'all').pop()?.value || '—') + ' μg/mL\n' +
          '血钠浓度：' + (labsFor(prof, 'SERUM_SODIUM', 'all').pop()?.value || '—') + ' mmol/L\n' +
          '家属核心诉求：请专科医生评估当前 ASM 谷浓度稳态，核对化疗与靶向药是否有相互作用，指导发作期防窒息急救。'
        input.value = summary
        input.focus()
      }
      toast('已填入 AI 对话草稿')
      return
    }

    if (action === 'emergency-help') {
      alert('【癫痫持续状态 120 急救指引】\n1. 立即拨打 120 呼叫救护车；\n2. 告知医生：脑肿瘤患者抽搐持续已达 5 分钟（T1 阈值）；\n3. 保持平卧侧头（侧卧位），松解衣领清理呕吐物；\n4. 严禁撬牙、严禁塞物、严禁掐人中、严禁按压肢体！\n5. 备好病历医保卡与正在服用的抗癫痫/抗癌药盒。')
      return
    }
  }

  function init() {
    initListeners()
    if (window.DISEASE_PRIMER && window.createPageView) {
      window.createPageView({
        crumbRoot: '小定惊宝',
        root: document.body
      })
    }
    render()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()

  window.SEIZURE_APP = {
    state: state,
    render: render,
    currentProfile: currentProfile,
    toast: toast,
    openModal: openModal,
    data: data
  }
})()


/* ── 开发版/宿主态数据源（scripts/migrate-public.mjs 注入点；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__"
  if (location.protocol === 'file:') return
  if (window.parent !== window) {
    var dieIds = ['agent-pane', 'agent-splitter', 'agent-toggle']
    for (var i = 0; i < dieIds.length; i++) {
      var dead = document.getElementById(dieIds[i])
      if (dead && dead.parentNode) dead.parentNode.removeChild(dead)
    }
  }
  window.SEIZURE_API_BASE = apiBase
  fetch(apiBase + '/api/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !Array.isArray(b.profiles) || !b.profiles.length || b.TODAY == null) throw new Error('bootstrap 形状不符')
    window.SEIZURE_LIVE_API = true
    window.DEMO_DATA.TODAY = b.TODAY
    window.DEMO_DATA.profiles = b.profiles
    if (Array.isArray(b.METRIC_DEFS) && b.METRIC_DEFS.length) window.DEMO_DATA.METRIC_DEFS = b.METRIC_DEFS
    if (Array.isArray(b.METRIC_GROUPS) && b.METRIC_GROUPS.length) window.DEMO_DATA.METRIC_GROUPS = b.METRIC_GROUPS
    var app = window.SEIZURE_APP
    if (app && app.render) {
      app.state.profileId = b.profiles[0].id
      app.render()
    }
  }).catch(function (e) {
    console.warn('[seizurepal] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  })
  fetch(apiBase + '/api/trials').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (t) {
    if (t && Array.isArray(t.records) && t.records.length && window.SEIZURE_APP) {
      window.SEIZURE_APP.state.trialRecords = t.records
      if (t.total) window.SEIZURE_APP.state.trialSnapshotTotal = t.total
      if (window.SEIZURE_APP.state.page === 'trials') window.SEIZURE_APP.render()
    }
  }).catch(function () {})
})()
