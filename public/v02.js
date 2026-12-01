/* 小定惊宝 SeizurePal v0.2.0 五步闭环：救治路径卡 + 6维对比 / TOP1-3 应急医院医生 / 多评分工作台 / 急诊医生接手卡。
 * 持久化：live API 时写 SQLite app_setting（/api/settings，key 以 se. 开头），否则 localStorage。 */
;(function () {
  'use strict'

  function $(s, r) { return (r || document).querySelector(s) }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }
  function app() { return window.SEIZURE_APP }
  function prof() { return app().currentProfile() }

  var CAPS = [
    { key: 'er24', label: '24h 急诊神经内科/抢救室' },
    { key: 'ivasm', label: '可静脉负荷抗癫痫药' },
    { key: 'icueeg', label: 'ICU + 连续脑电（cEEG）' },
    { key: 'neuroonc', label: '神经外科/肿瘤 MDT' }
  ]

  var PATHS = [
    {
      id: 'p1', title: '0–5min 院前/急诊一线苯二氮䓬足量终止', win: '0–5 min', need: ['er24'],
      tips: '计时并录像；侧卧、移开硬物；不撬牙、不塞物、不按压肢体；立即拨 120，报告「肿瘤患者抽搐」。',
      ask: '医生，若发作超过 5 分钟，一线苯二氮䓬应在院前还是到院后给？剂量如何按体重核对？',
      dims: ['0–5 min', '足量苯二氮䓬（医护给药）', '计时、侧卧、呼叫 120', '24h 急诊抢救室', '禁撬牙塞物/禁强按压', '5 分钟未停即为 T1'],
      jump: ['timeline', 'rescue'], jumpLabel: '去看院前急救时间轴'
    },
    {
      id: 'p2', title: '5–20min 二线静脉抗癫痫药负荷', win: '5–20 min', need: ['er24', 'ivasm'],
      tips: '携带在用抗癫痫药盒与化疗/靶向方案清单；说明是否在用酶诱导药。',
      ask: '一线无效后二线选哪类静脉药？与我正在用的化疗/靶向药有无相互作用？',
      dims: ['5–20 min', '静脉负荷（非酶诱导优先）', '提供用药清单', '急诊 + 静脉 ASM 能力', '避免苯妥英/卡马西平干扰化疗', '20–30 min 评估是否难治'],
      jump: ['treatment', 'ddi_screen'], jumpLabel: '去做酶诱导 DDI 核对'
    },
    {
      id: 'p3', title: '难治性 SE：麻醉镇静 + 连续脑电 ICU', win: '>20–30 min', need: ['er24', 'ivasm', 'icueeg'],
      tips: '转入 ICU 前确认接收床位与 cEEG；家属留一名联系人持续在场。',
      ask: '若转为难治性 SE，是否需要气管插管与麻醉镇静？cEEG 目标与停药计划是什么？',
      dims: ['>20–30 min', '麻醉镇静 + cEEG 监测', '签署知情、保持联系', 'ICU + 连续脑电', '避免镇静期无 EEG 监测', 'T2 时间窗已过'],
      jump: ['care', 'tumor_eeg'], jumpLabel: '去看 EEG 与脑肿瘤记录'
    },
    {
      id: 'p4', title: '脑转移/电解质/免疫脑炎病因急诊修正', win: '同步进行', need: ['er24', 'neuroonc'],
      tips: '带上最近血钠/钙/镁、MRI、免疫治疗史；告知是否近期用过免疫检查点抑制剂。',
      ask: '这次发作更像脑转移进展、低钠低钙，还是免疫相关脑炎？需要哪些急诊检查与会诊？',
      dims: ['同步 0–60 min', '纠正电解质/影像/脑炎评估', '带齐化验与 MRI', '神经外科/肿瘤 MDT', '勿自行补钠补钙', '病因不清则不停升级'],
      jump: ['care', 'electrolyte'], jumpLabel: '去看电解质危急值'
    }
  ]
  var DIM_HEAD = ['时间窗', '核心措施', '家属可做', '需要的医院能力', '红线禁忌', '升级信号']

  var SEED = [
    ['示例急救中心 A（三甲）', '值班神内 张医生', '120 转送', ['er24', 'ivasm', 'icueeg', 'neuroonc']],
    ['示例肿瘤医院 B', '神经肿瘤 李医生', '010-0000-0001', ['er24', 'ivasm', 'neuroonc']],
    ['示例区医院 C', '急诊科 王医生', '010-0000-0002', ['er24']]
  ]

  var st = { path: 'p1', hosp: {}, score: {}, drag: null, timer: null }

  /* ── 持久化 ── */
  function apiOn() { return window.SEIZURE_LIVE_API && window.SEIZURE_API_BASE != null }
  function save(key, obj) {
    var val = JSON.stringify(obj)
    try { localStorage.setItem(key, val) } catch (e) { /* ignore */ }
    if (apiOn()) {
      fetch(window.SEIZURE_API_BASE + '/api/settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: key, value: val }) }).catch(function () {})
    }
  }
  function load(key, cb) {
    var local = null
    try { local = JSON.parse(localStorage.getItem(key) || 'null') } catch (e) { local = null }
    if (!apiOn()) return cb(local)
    fetch(window.SEIZURE_API_BASE + '/api/settings?key=' + encodeURIComponent(key)).then(function (r) { return r.json() }).then(function (j) {
      var v = null
      try { v = j && j.value ? JSON.parse(j.value) : null } catch (e) { v = null }
      cb(v || local)
    }).catch(function () { cb(local) })
  }
  function hKey() { return 'se.hosp.' + prof().id }
  function sKey() { return 'se.score.' + prof().id }

  function hospData() {
    var id = prof().id
    if (!st.hosp[id]) {
      var d = {}
      PATHS.forEach(function (p) {
        d[p.id] = SEED.map(function (s, i) { return { id: p.id + '-' + i, name: s[0], doctor: s[1], phone: s[2], caps: s[3].slice(), note: '虚构示例，请替换为本地真实医院' } })
      })
      st.hosp[id] = d
      load(hKey(), function (v) { if (v && v.p1) { st.hosp[id] = v; if (isOn('hospitals')) rerender() } })
    }
    return st.hosp[id]
  }
  function isOn(sub) { var s = app().state; return s.page === 'rescue' && s.sub.rescue === sub }
  function rerender() { app().render() }
  function persistHosp() { save(hKey(), hospData()) }

  /* ── 救治路径卡 + 6 维对比 ── */
  function pathById(id) { return PATHS.filter(function (p) { return p.id === id })[0] || PATHS[0] }

  function resourceGroup(p) {
    var list = hospData()[p.id] || []
    return list.slice(0, 3).map(function (h, i) { return (i + 1) + '. ' + esc(h.name) }).join('；') || '尚未设置'
  }

  function renderPaths() {
    var sel = pathById(st.path)
    var cards = PATHS.map(function (p, i) {
      return '<button type="button" class="path-card' + (p.id === st.path ? ' active' : '') + '" data-v02-path="' + p.id + '">' +
        '<span class="pill-tag">路径 ' + (i + 1) + ' · ' + esc(p.win) + '</span><strong>' + esc(p.title) + '</strong></button>'
    }).join('')
    var detail = '<div class="path-detail" id="path-detail"><h3 class="sub-h3">' + esc(sel.title) + '</h3>' +
      '<p><b>患者提醒：</b>' + esc(sel.tips) + '</p>' +
      '<p><b>问医生话术：</b>「' + esc(sel.ask) + '」</p>' +
      '<p><b>关联医院资源组 TOP3：</b>' + resourceGroup(sel) + '</p>' +
      '<div class="actions-row"><button type="button" class="btn-primary" data-v02-jump="' + sel.jump.join(':') + '">' + esc(sel.jumpLabel) + '</button>' +
      '<button type="button" class="btn-ghost" data-v02-jump="rescue:hospitals">去看该路径应急医院和医生</button></div></div>'
    var table = '<h3 class="sub-h3">6 维对比表</h3><table class="data-table" id="path-compare"><thead><tr><th>路径</th>' +
      DIM_HEAD.map(function (h) { return '<th>' + h + '</th>' }).join('') + '</tr></thead><tbody>' +
      PATHS.map(function (p) { return '<tr><td><strong>' + esc(p.title) + '</strong></td>' + p.dims.map(function (d) { return '<td>' + esc(d) + '</td>' }).join('') + '</tr>' }).join('') +
      '</tbody></table>'
    return '<section class="card"><div class="card-head"><div><h2>肿瘤患者癫痫持续状态 · 4 条救治路径</h2><p>点击卡片查看提醒、问医生话术与关联医院；示例流程，具体处置以急诊医生为准。</p></div></div>' +
      '<div class="grid four path-grid">' + cards + '</div>' + detail + table + '</section>'
  }

  /* ── TOP1-3 应急医院和医生 ── */
  function capsOk(p, h) { return p.need.every(function (k) { return h.caps.indexOf(k) >= 0 }) }
  function missingCaps(p, h) {
    return p.need.filter(function (k) { return h.caps.indexOf(k) < 0 }).map(function (k) { return CAPS.filter(function (c) { return c.key === k })[0].label })
  }

  function renderHospitals() {
    var data = hospData()
    return '<section class="card"><div class="card-head"><div><h2>路径关联 TOP 1–3 应急医院和医生</h2>' +
      '<p>可拖拽排序，或用 ↑/↓；❤️ 设为首选需通过「🔒 防送错医院救治能力强制打勾门禁」。</p></div></div>' +
      PATHS.map(function (p) {
        var list = data[p.id]
        return '<div class="hosp-group" data-group="' + p.id + '"><h3 class="sub-h3">' + esc(p.title) + '</h3>' +
          '<div class="cap-gate">🔒 防送错医院救治能力强制打勾门禁：该路径必须具备 ' + p.need.map(function (k) { return CAPS.filter(function (c) { return c.key === k })[0].label }).join(' + ') + '</div>' +
          list.map(function (h, i) {
            var ok = capsOk(p, h)
            return '<div class="hosp-row' + (i === 0 ? ' rank1' : '') + '" draggable="true" data-group="' + p.id + '" data-hid="' + esc(h.id) + '">' +
              '<span class="hosp-rank">' + (i + 1) + '</span>' +
              '<div class="hosp-main"><strong>' + esc(h.name) + '</strong> ' + (i === 0 ? '<span class="tag ok">🏠❤️ 首选送医</span> ' : '') +
              '<span class="tag' + (ok ? ' ok' : '') + '">' + (ok ? '能力已核对' : '缺：' + esc(missingCaps(p, h).join('、'))) + '</span>' +
              '<p>' + esc(h.doctor) + ' · ' + esc(h.phone) + '</p>' +
              '<div class="chips">' + CAPS.map(function (c) {
                return '<label class="chip"><input type="checkbox" data-v02-cap="' + esc(h.id) + '|' + p.id + '|' + c.key + '"' + (h.caps.indexOf(c.key) >= 0 ? ' checked' : '') + '> ' + esc(c.label) + '</label>'
              }).join('') + '</div></div>' +
              '<div class="hosp-actions">' +
              '<button type="button" class="btn-mini" data-v02-move="up|' + p.id + '|' + esc(h.id) + '">↑</button>' +
              '<button type="button" class="btn-mini" data-v02-move="down|' + p.id + '|' + esc(h.id) + '">↓</button>' +
              '<button type="button" class="btn-mini" data-v02-fav="' + p.id + '|' + esc(h.id) + '">❤️ 设为首选</button>' +
              '<button type="button" class="btn-mini" data-v02-edit="' + p.id + '|' + esc(h.id) + '">编辑</button>' +
              '<button type="button" class="btn-mini" data-v02-del="' + p.id + '|' + esc(h.id) + '">删除</button></div></div>'
          }).join('') +
          '<div class="actions-row"><button type="button" class="btn-ghost" data-v02-add="' + p.id + '">＋ 新增医院/医生</button></div></div>'
      }).join('') + '</section>'
  }

  function findH(pid, hid) {
    var list = hospData()[pid]
    for (var i = 0; i < list.length; i++) if (list[i].id === hid) return { list: list, i: i, h: list[i] }
    return null
  }

  function moveTo(pid, from, to) {
    var list = hospData()[pid]
    if (to < 0 || to >= list.length || from === to) return
    list.splice(to, 0, list.splice(from, 1)[0])
    persistHosp(); rerender()
  }

  function hospForm(h) {
    h = h || { name: '', doctor: '', phone: '', note: '' }
    return '<div class="form-group"><label class="form-label">医院名称</label><input class="form-input" id="v02-h-name" value="' + esc(h.name) + '"></div>' +
      '<div class="form-group"><label class="form-label">医生/科室</label><input class="form-input" id="v02-h-doc" value="' + esc(h.doctor) + '"></div>' +
      '<div class="form-group"><label class="form-label">电话</label><input class="form-input" id="v02-h-phone" value="' + esc(h.phone) + '"></div>' +
      '<div class="form-group"><label class="form-label">备注</label><input class="form-input" id="v02-h-note" value="' + esc(h.note || '') + '"></div>'
  }

  function onHospClick(t) {
    var a
    if ((a = t.closest('[data-v02-move]'))) {
      var m = a.getAttribute('data-v02-move').split('|'), f = findH(m[1], m[2])
      if (f) moveTo(m[1], f.i, m[0] === 'up' ? f.i - 1 : f.i + 1)
      return true
    }
    if ((a = t.closest('[data-v02-fav]'))) {
      var q = a.getAttribute('data-v02-fav').split('|'), g = findH(q[0], q[1]), p = pathById(q[0])
      if (!g) return true
      if (!capsOk(p, g.h)) { app().toast('🔒 门禁拦截：该院缺 ' + missingCaps(p, g.h).join('、') + '，不能设为首选送医'); return true }
      moveTo(q[0], g.i, 0)
      app().toast('已设为首选送医')
      return true
    }
    if ((a = t.closest('[data-v02-del]'))) {
      var d = a.getAttribute('data-v02-del').split('|'), x = findH(d[0], d[1])
      if (x) { x.list.splice(x.i, 1); persistHosp(); rerender() }
      return true
    }
    if ((a = t.closest('[data-v02-edit]'))) {
      var e = a.getAttribute('data-v02-edit').split('|'), y = findH(e[0], e[1])
      if (!y) return true
      app().openModal('编辑医院/医生', hospForm(y.h), function () {
        y.h.name = $('#v02-h-name').value || y.h.name
        y.h.doctor = $('#v02-h-doc').value
        y.h.phone = $('#v02-h-phone').value
        y.h.note = $('#v02-h-note').value
        persistHosp(); rerender()
      })
      return true
    }
    if ((a = t.closest('[data-v02-add]'))) {
      var pid = a.getAttribute('data-v02-add')
      app().openModal('新增医院/医生', hospForm(), function () {
        var list = hospData()[pid]
        list.push({ id: pid + '-' + Date.now().toString(36), name: $('#v02-h-name').value || '未命名医院', doctor: $('#v02-h-doc').value, phone: $('#v02-h-phone').value, caps: [], note: $('#v02-h-note').value })
        persistHosp(); rerender()
      })
      return true
    }
    return false
  }

  /* ── 评分工作台 ── */
  var VARS = [
    { k: 'dur', label: '本次发作已持续（分钟）', type: 'number' },
    { k: 'stype', label: '最严重发作类型', type: 'select', opts: [['', '待补'], ['0', '局灶/失神/肌阵挛'], ['1', '全面强直阵挛'], ['2', '昏迷中的非惊厥性 SE']] },
    { k: 'cons', label: '意识', type: 'select', opts: [['', '待补'], ['0', '清醒/嗜睡'], ['1', '昏睡/昏迷']] },
    { k: 'age', label: '年龄（岁）', type: 'number' },
    { k: 'prev', label: '既往有癫痫发作史', type: 'select', opts: [['', '待补'], ['0', '有'], ['1', '无/不详']] },
    { k: 'na', label: '血钠 mmol/L', type: 'number' },
    { k: 'ca', label: '血钙 mmol/L', type: 'number' },
    { k: 'mg', label: '血镁 mmol/L', type: 'number' },
    { k: 'ind', label: '在用酶诱导型 ASM', type: 'select', opts: [['', '待补'], ['0', '否（非酶诱导）'], ['1', '是（苯妥英/卡马西平/苯巴比妥）']] }
  ]

  function lastLab(p, re) {
    var rows = (p.labs || []).filter(function (l) { return re.test(l.metricKey) })
    rows.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)) })
    return rows.length ? rows[rows.length - 1].value : ''
  }
  function archiveVals() {
    var p = prof(), asm = p.asmLogs || []
    var inducing = asm.length ? (asm.some(function (a) { return a.isEnzymeInducing }) ? '1' : '0') : ''
    return {
      dur: lastLab(p, /SEIZURE_MAX_DURATION/), age: p.age || '',
      na: lastLab(p, /SODIUM/), ca: lastLab(p, /CALCIUM/), mg: lastLab(p, /MAGNES/), ind: inducing,
      stype: '', cons: '', prev: ''
    }
  }
  function scoreVals() {
    var id = prof().id
    if (!st.score[id]) {
      st.score[id] = archiveVals()
      load(sKey(), function (v) { if (v && v.vals) { st.score[id] = v.vals; if (app().state.page === 'score') rerender() } })
    }
    return st.score[id]
  }
  function has(v) { return v !== '' && v != null && !isNaN(Number(v)) }

  function compute(v) {
    var out = { t: [], stess: null, partial: 0, missing: [], lab: [], ddi: '' }
    if (has(v.dur)) {
      var d = Number(v.dur)
      out.t.push(d >= 30 ? 'T2（≥30 min）：已达长时程损伤风险窗，按难治性 SE 路径升级' : d >= 5 ? 'T1（≥5 min）：已达持续状态，须立即终止发作' : '未达 T1（<5 min），继续计时、保持警惕')
    } else out.missing.push('发作时长')
    var ks = ['stype', 'cons', 'age', 'prev'], sum = 0, n = 0
    ks.forEach(function (k) {
      if (!has(v[k])) { out.missing.push(k); return }
      n++
      sum += k === 'age' ? (Number(v.age) >= 65 ? 2 : 0) : Number(v[k])
    })
    out.partial = sum
    out.stess = n === 4 ? sum : null
    if (has(v.na)) { var na = Number(v.na); if (na < 125) out.lab.push('血钠 ' + na + ' 危急（<125）'); else if (na < 130) out.lab.push('血钠 ' + na + ' 偏低（<130）') }
    if (has(v.ca) && Number(v.ca) < 1.9) out.lab.push('血钙 ' + v.ca + ' 危急（<1.9）')
    if (has(v.mg) && Number(v.mg) < 0.5) out.lab.push('血镁 ' + v.mg + ' 危急（<0.5）')
    if (v.ind === '1') out.ddi = '⚠ 酶诱导型 ASM 与靶向/化疗存在代谢冲突，须请医生核对替换'
    else if (v.ind === '0') out.ddi = '未发现酶诱导冲突'
    return out
  }

  function liveHtml(v) {
    var r = compute(v)
    var badge = r.stess == null ? 'STESS 待补（已得 ' + r.partial + ' 分，暂定）' : 'STESS ' + r.stess + '/6 · ' + (r.stess >= 3 ? '预后不良风险较高' : '预后不良风险较低')
    return '<div id="score-live-area"><span class="pill-tag" id="score-live-badge">' + esc(badge) + '</span>' +
      '<ul class="list"><li>ILAE：' + esc(r.t[0] || '发作时长待补') + '</li>' +
      '<li>电解质：' + esc(r.lab.join('；') || '未见危急值（或待补）') + '</li>' +
      '<li>ASM 酶诱导：' + esc(r.ddi || '待补') + '</li></ul></div>'
  }

  function varHtml(d, v) {
    var val = v[d.k], miss = !has(val)
    var ctl = d.type === 'select'
      ? '<select class="form-select" data-v02-var="' + d.k + '">' + d.opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>' }).join('') + '</select>'
      : '<input class="form-input" type="number" step="any" data-v02-var="' + d.k + '" value="' + esc(val) + '">'
    return '<div class="score-var' + (miss ? ' missing' : '') + '" data-var="' + d.k + '"><label class="form-label">' + esc(d.label) + '</label>' + ctl +
      '<span class="tag' + (miss ? '' : ' ok') + '">' + (miss ? '待补' : '已填') + '</span></div>'
  }

  function renderScore() {
    var v = scoreVals()
    return '<section class="card"><div class="card-head"><div><h2>多评分工作台：ILAE T1/T2 · STESS 0–6 · 电解质与 ASM 冲突</h2>' +
      '<p>逐项拆分，缺失标「待补」；修改任一项即时重算，不丢焦点。</p></div></div>' +
      '<div class="score-vars">' + VARS.map(function (d) { return varHtml(d, v) }).join('') + '</div>' +
      '<div class="form-group"><label class="form-label">急诊口述</label><textarea class="form-textarea" id="v02-voice" rows="2" placeholder="可语音输入或点按钮填入示例"></textarea></div>' +
      '<div class="actions-row"><button type="button" class="btn-ghost" data-v02-act="voice">填入急诊口述示例</button>' +
      '<button type="button" class="btn-ghost" data-v02-act="restore">恢复档案已存值</button>' +
      '<button type="button" class="btn-primary" data-v02-act="save-score">保存并评分</button></div>' +
      liveHtml(v) +
      '<h3 class="sub-h3">共享变量</h3><table class="data-table" id="score-shared"><thead><tr><th>变量</th><th>当前值</th><th>用于</th></tr></thead><tbody>' +
      VARS.map(function (d) { return '<tr><td>' + esc(d.label) + '</td><td data-shared="' + d.k + '">' + (has(v[d.k]) ? esc(v[d.k]) : '待补') + '</td><td>' + (/^(dur)$/.test(d.k) ? 'ILAE' : /^(na|ca|mg)$/.test(d.k) ? '电解质' : d.k === 'ind' ? 'ASM 冲突' : 'STESS') + '</td></tr>' }).join('') +
      '</tbody></table></section>'
  }

  function refreshLive() {
    var v = scoreVals(), area = $('#score-live-area')
    if (area) area.outerHTML = liveHtml(v)
    VARS.forEach(function (d) {
      var box = $('.score-var[data-var="' + d.k + '"]'), miss = !has(v[d.k])
      if (box) { box.classList.toggle('missing', miss); var tg = $('.tag', box); if (tg) { tg.textContent = miss ? '待补' : '已填'; tg.classList.toggle('ok', !miss) } }
      var cell = $('[data-shared="' + d.k + '"]'); if (cell) cell.textContent = miss ? '待补' : v[d.k]
    })
  }

  function parseVoice(text, v) {
    var m
    if ((m = text.match(/持续\s*(\d+(?:\.\d+)?)\s*分/))) v.dur = m[1]
    if ((m = text.match(/(\d+)\s*岁/))) v.age = m[1]
    if ((m = text.match(/血钠\s*(\d+(?:\.\d+)?)/))) v.na = m[1]
    if ((m = text.match(/血钙\s*(\d+(?:\.\d+)?)/))) v.ca = m[1]
    if ((m = text.match(/血镁\s*(\d+(?:\.\d+)?)/))) v.mg = m[1]
    if (/强直阵挛|全面/.test(text)) v.stype = '1'
    if (/昏迷|意识不清|昏睡/.test(text)) v.cons = '1'; else if (/意识清|嗜睡/.test(text)) v.cons = '0'
    if (/既往有癫痫|有癫痫史/.test(text)) v.prev = '0'; else if (/无癫痫史|首次发作/.test(text)) v.prev = '1'
    if (/苯妥英|卡马西平|苯巴比妥/.test(text)) v.ind = '1'
  }

  function onActClick(act) {
    var v = scoreVals()
    if (act === 'voice') {
      var s = '肿瘤患者，68岁，全面强直阵挛发作持续12分钟，意识不清，既往有癫痫史，血钠124，血钙1.85，血镁0.6，正在服用苯妥英钠。'
      var ta = $('#v02-voice'); if (ta) ta.value = s
      parseVoice(s, v); rerender()
    } else if (act === 'restore') {
      st.score[prof().id] = archiveVals(); rerender(); app().toast('已恢复档案已存值')
    } else if (act === 'save-score') {
      var r = compute(v)
      save(sKey(), { vals: v, stess: r.stess, savedAt: new Date().toISOString() })
      refreshLive()
      app().toast('已保存并评分' + (r.stess == null ? '（STESS 仍有待补）' : '：STESS ' + r.stess + '/6'))
    }
  }

  /* ── 急诊医生接手卡 ── */
  function openHandoff() {
    var p = prof(), a = archiveVals(), asm = (p.asmLogs || []).map(function (x) { return x.drugName }).join('、') || '待补'
    var top = (hospData().p1 || [])[0]
    var boxes = [
      ['1 患者', p.name + (p.age ? '，' + p.age + ' 岁' : '') + '；' + (p.meta || '肿瘤相关惊厥')],
      ['2 发作', '本次持续 ' + (a.dur || '待补') + ' 分钟；已用急救药物与时间：待现场补充'],
      ['3 在用药', 'ASM：' + asm + '；酶诱导：' + (a.ind === '1' ? '是' : a.ind === '0' ? '否' : '待补') + '；抗肿瘤方案见档案'],
      ['4 化验', '血钠 ' + (a.na || '待补') + ' / 血钙 ' + (a.ca || '待补') + ' / 血镁 ' + (a.mg || '待补')],
      ['5 送达与联系', '首选送医：' + (top ? top.name : '待补') + '；家属电话与过敏史待补']
    ]
    app().openModal('🚑 急诊医生接手卡（30 秒）',
      '<p>倒计时 <b id="handoff-timer">30</b> 秒内向接手医生念完 5 框。</p><div class="handoff-grid">' +
      boxes.map(function (b) { return '<div class="handoff-box"><strong>' + esc(b[0]) + '</strong><p>' + esc(b[1]) + '</p></div>' }).join('') + '</div>',
      function () { if (st.timer) clearInterval(st.timer) })
    var left = 30
    if (st.timer) clearInterval(st.timer)
    st.timer = setInterval(function () {
      left--
      var el = $('#handoff-timer')
      if (!el || left < 0) { clearInterval(st.timer); return }
      el.textContent = left
    }, 1000)
    var dlg = $('#dialog'); if (dlg) dlg.addEventListener('close', function () { if (st.timer) clearInterval(st.timer) }, { once: true })
  }

  /* ── 事件 ── */
  function init() {
    document.addEventListener('click', function (ev) {
      var t = ev.target, a
      if ((a = t.closest('[data-v02-path]'))) { st.path = a.getAttribute('data-v02-path'); rerender(); return }
      if ((a = t.closest('[data-v02-jump]'))) {
        var j = a.getAttribute('data-v02-jump').split(':'), s = app().state
        s.page = j[0]; s.sub[j[0]] = j[1]; rerender(); return
      }
      if (t.closest('#btn-handoff')) { openHandoff(); return }
      if ((a = t.closest('[data-v02-act]'))) { onActClick(a.getAttribute('data-v02-act')); return }
      if (t.closest('[data-v02-move],[data-v02-fav],[data-v02-del],[data-v02-edit],[data-v02-add]')) onHospClick(t)
    })
    document.addEventListener('change', function (ev) {
      var c = ev.target.getAttribute && ev.target.getAttribute('data-v02-cap')
      if (!c) return
      var k = c.split('|'), f = findH(k[1], k[0])
      if (!f) return
      var i = f.h.caps.indexOf(k[2])
      if (ev.target.checked && i < 0) f.h.caps.push(k[2])
      if (!ev.target.checked && i >= 0) f.h.caps.splice(i, 1)
      persistHosp(); rerender()
    })
    document.addEventListener('input', function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute('data-v02-var')
      if (!k) return
      scoreVals()[k] = ev.target.value
      refreshLive()
    })
    document.addEventListener('dragstart', function (ev) {
      var row = ev.target.closest && ev.target.closest('.hosp-row')
      if (!row) return
      st.drag = { g: row.getAttribute('data-group'), id: row.getAttribute('data-hid') }
      row.classList.add('dragging')
      if (ev.dataTransfer) { ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/plain', st.drag.id) } catch (e) { /* ignore */ } }
    })
    document.addEventListener('dragover', function (ev) {
      var row = ev.target.closest && ev.target.closest('.hosp-row')
      if (row && st.drag && row.getAttribute('data-group') === st.drag.g) { ev.preventDefault(); row.classList.add('drop-over') }
    })
    document.addEventListener('dragleave', function (ev) {
      var row = ev.target.closest && ev.target.closest('.hosp-row'); if (row) row.classList.remove('drop-over')
    })
    document.addEventListener('drop', function (ev) {
      var row = ev.target.closest && ev.target.closest('.hosp-row')
      if (!row || !st.drag || row.getAttribute('data-group') !== st.drag.g) return
      ev.preventDefault()
      var g = st.drag.g, from = findH(g, st.drag.id), to = findH(g, row.getAttribute('data-hid'))
      st.drag = null
      if (from && to) moveTo(g, from.i, to.i)
    })
    document.addEventListener('dragend', function () { st.drag = null; $$('.hosp-row').forEach(function (r) { r.classList.remove('dragging', 'drop-over') }) })
  }

  init()
  window.SEIZURE_V02 = { renderPaths: renderPaths, renderHospitals: renderHospitals, renderScore: renderScore, state: st, compute: compute, PATHS: PATHS }
})()
