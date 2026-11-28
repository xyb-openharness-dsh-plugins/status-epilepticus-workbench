/* 35 号 · 癫痫持续状态 / 肿瘤相关惊厥急症临床试验粗筛纯函数（小定惊宝 SeizurePal · 仅展示层计算）
 * 红线约束：
 *   1. 判据只来自快照真实字段（title/conditions/studyType/overallStatus/hasChinaSite/healthyVolunteers）；未结构化项标 '?' 不进已对照分母；
 *   2. 可对照项不足 2 条不出百分数（pct = null，归入「需补充信息」）；
 *   3. 待确认（'?'）按 0 符合计，不进已对照分母；
 *   4. 受试人群红线：健康人群 / 预防性疫苗试验一律判「硬性条件不满足」（pct: 0）；
 *   5. 符合度 pct 只在展示层计算，不写判读列、不称"入选资格"或"疗效预测"；
 *   6. 登记状态一律标注「未核实，以官方登记页与主诊医生为准 · 快照 2026-11-28」。
 */
;(function (global) {
  'use strict'

  var RELEVANT = /status\s+epilepticus|convulsive\s+status|seizure\s+cluster|glioma[-\s]?associated\s+seizure|brain\s+tumor[-\s]?related\s+epilep|brain\s+metastas|refractory\s+status|levetiracetam|valpro|lacosamide|brivaracetam|brexanolone|ganaxolone|midazolam|癫痫持续状态|惊厥急症|脑胶质瘤|脑转移瘤|难治性发作|左乙拉西坦|丙戊酸|拉考沙胺|咪达唑仑|布瓦西坦|加奈索龙/i

  function items(facts, prefs) {
    var out = []
    var title = String((facts && (facts.fullTitle || facts.title)) || '')
    var conds = Array.isArray(facts && facts.conditions) ? facts.conditions.join(' / ') : String((facts && facts.conditions) || '')
    var haystack = title + ' ' + conds
    var rawType = String((facts && (facts.rawStudyType || facts.studyType)) || '')
    var status = String((facts && (facts.overallStatus || facts.status)) || '')
    var hasChina = Boolean(facts && facts.hasChinaSite)
    var prefType = prefs && prefs.type ? String(prefs.type) : 'all'
    var prefRegion = prefs && prefs.region ? String(prefs.region) : 'all'
    var prefSubtype = prefs && prefs.subtype ? String(prefs.subtype) : 'all'

    /* ① 疾病相关性（硬性条件） */
    var relOk = Boolean(facts && facts.isSeSpecific) || RELEVANT.test(haystack)
    out.push({
      state: relOk ? '✓' : '✕',
      label: '与本台疾病相关（癫痫持续状态 SE / 脑肿瘤相关惊厥 / 院前与急诊二线用药）',
      hard: true,
      got: '题目「' + (title.length > 48 ? title.slice(0, 48) + '…' : title) + '」',
      req: '登记题目或适应症字段包含 Status Epilepticus / Seizure Clusters / Brain Tumor-Related Seizures / Levetiracetam / Lacosamide 相关词条'
    })

    /* ①b 受试人群红线：健康人群 / 预防性疫苗试验不是癫痫持续状态或脑肿瘤惊厥患者治疗研究 */
    var healthyPop = Boolean(facts && facts.healthyVolunteers) ||
      /healthy\s+(volunteer|participant|female|male|adult|child|subject|women|men)s?|健康(人群|志愿者|受试者)/i.test(haystack + ' ' + title)
    var prophVaccine = /vaccin|疫苗/i.test(haystack + ' ' + title) &&
      /immunogenicity|prophylactic|preventive|phase\s*1\s*healthy|免疫原性|预防性/i.test(haystack + ' ' + title) &&
      !/seizure|epilep|status|glioma|惊厥|癫痫/i.test(title)
    if (healthyPop || prophVaccine) {
      out.push({
        state: '✕',
        label: '受试人群为惊厥与癫痫持续状态患者（非健康人群 / 预防性疫苗试验）',
        hard: true,
        got: '题目/入排字段提示：接受健康志愿者或属于预防性疫苗研究',
        req: '本台只对照癫痫持续状态或肿瘤惊厥患者干预或登记研究；健康人群或预防性疫苗试验不适用'
      })
    }

    /* ② 研究类型偏好 */
    if (prefType !== 'all') {
      var wantInterv = prefType === 'interventional'
      var isInterv = /INTERVENTIONAL|干预|介入/i.test(rawType)
      var isObs = /OBSERVATIONAL|观察/i.test(rawType)
      var typeKnown = isInterv || isObs
      out.push({
        state: !typeKnown ? '?' : ((wantInterv && isInterv) || (!wantInterv && isObs) ? '✓' : '✕'),
        label: '研究类型与偏好一致',
        hard: false,
        got: rawType ? '快照字段 studyType：「' + rawType + '」' : '快照未填 studyType（待核对原登记页）',
        req: '建档偏好：' + (wantInterv ? '干预性研究（INTERVENTIONAL）' : '观察性研究（OBSERVATIONAL）')
      })
    } else if (rawType) {
      out.push({
        state: /INTERVENTIONAL|OBSERVATIONAL|干预|观察/i.test(rawType) ? '✓' : '?',
        label: '已登记明确研究类型',
        hard: false,
        got: '快照字段 studyType：「' + rawType + '」',
        req: '登记库具备明确研究类型字段'
      })
    }

    /* ③ 地区/中国中心偏好 */
    if (prefRegion === 'china') {
      out.push({
        state: hasChina ? '✓' : '✕',
        label: '有中国大陆境内开展中心',
        hard: false,
        got: hasChina ? '快照标注有中国中心' : '无中国中心记录（境外或未标）',
        req: '档案偏好：设有中国大陆境内中心'
      })
    } else if (hasChina) {
      out.push({
        state: '✓',
        label: '设有中国中心（跨国或国内多中心）',
        hard: false,
        got: '含中国开展中心',
        req: '方便就近随访或转诊咨询'
      })
    }

    /* ④ 亚型与干预药物特征 */
    if (prefSubtype === 'se_rescue_aed') {
      var mRescue = /esett|levetiracetam|valpro|lacosamide|brivaracetam|fosphenytoin|ganaxolone|brexanolone|左乙拉西坦|丙戊酸|拉考沙胺|布瓦西坦|加奈索龙/i.test(haystack)
      out.push({
        state: mRescue ? '✓' : '?',
        label: '登记词条涉及持续状态急救一线/二线药物（左乙拉西坦、丙戊酸、拉考沙胺或新型神经甾体）',
        hard: false,
        got: mRescue ? '标题/干预措施含二线静脉抗癫痫药物词条' : '快照未结构化标注急救药物，条目无法结构化，标为待确认，需核方案原文',
        req: '档案关注持续状态一线终止与二线负荷药物研究'
      })
    } else if (prefSubtype === 'btre_glioma_ddi') {
      var mGlio = /glioma|brain\s+tumor|brain\s+metastas|ddi|interaction|osimertinib|alectinib|temozolomide|脑肿瘤|脑胶质瘤|脑转移|相互作用|奥希替尼|替莫唑胺/i.test(haystack)
      out.push({
        state: mGlio ? '✓' : '?',
        label: '登记词条涉及脑肿瘤/脑转移伴发惊厥及避免酶诱导相互作用（DDI）方案',
        hard: false,
        got: mGlio ? '标题/适应症含脑恶性肿瘤与抗癫痫药协同词条' : '快照摘要未结构化标注脑肿瘤协同要求，条目无法结构化，标为待确认，需核方案原文',
        req: '档案关注脑肿瘤伴惊厥及抗癌靶向化疗相容性研究'
      })
    }

    /* ⑤ 招募状态（硬口径：登记状态未核实，始终标待确认 '?' 不进分母） */
    out.push({
      state: '?',
      label: '当前招募与入排资格（待核对官方登记页）',
      hard: false,
      got: '快照登记状态：' + (status || '未知') + '（登记状态一律未核实，条目无法结构化替代入排审核，标为待确认，需核方案原文 · 快照 2026-11-28）',
      req: '实时在招且符合全部入排标准——以 ClinicalTrials.gov 官方登记页与主诊医师核实为准'
    })

    return out
  }

  function score(itemListOrFacts, prefs) {
    var list = Array.isArray(itemListOrFacts) ? itemListOrFacts : items(itemListOrFacts || {}, prefs || {})
    var hardFail = list.some(function (i) { return i.hard && i.state === '✕' })
    var comparable = list.filter(function (i) { return i.state !== '?' })
    var unknown = list.filter(function (i) { return i.state === '?' }).length
    if (hardFail) {
      var failReason = '未满足硬性条件（疾病相关性或受试人群为癫痫持续状态/肿瘤惊厥患者）；仅作粗筛参考，登记状态未核实 · 快照 2026-11-28'
      return {
        items: list,
        pct: 0,
        ok: 0,
        matched: 0,
        m: comparable.length,
        checked: comparable.length,
        unknown: unknown,
        tier: '硬性条件不满足',
        reason: failReason,
        note: failReason
      }
    }
    if (comparable.length < 2) {
      var okLow = comparable.filter(function (i) { return i.state === '✓' }).length
      var lowReason = '可对照项不足 2 条，暂不出粗筛百分数；待确认项按 0 符合计，需核方案原文 · 快照 2026-11-28'
      return {
        items: list,
        pct: null,
        ok: okLow,
        matched: okLow,
        m: comparable.length,
        checked: comparable.length,
        unknown: unknown,
        tier: '需补充信息',
        reason: lowReason,
        note: lowReason
      }
    }
    var ok = comparable.filter(function (i) { return i.state === '✓' }).length
    var pct = Math.round((ok / comparable.length) * 100)
    var okReason = '粗筛符合度仅反映已对照字段命中比例，不是入组资格，也不代表效果；登记状态未核实 · 快照 2026-11-28'
    return {
      items: list,
      pct: pct,
      ok: ok,
      matched: ok,
      m: comparable.length,
      checked: comparable.length,
      unknown: unknown,
      tier: tierOf(pct),
      reason: okReason,
      note: okReason
    }
  }

  function tierOf(pct) {
    if (pct == null) return '需补充信息'
    if (pct >= 75) return '字段都对得上'
    if (pct >= 40) return '部分对得上'
    if (pct >= 1) return '需补充信息'
    return '硬性条件不满足'
  }

  function tierLabel(pct) {
    if (pct == null) return '需补充信息（可对照不足 2 条）'
    if (pct >= 75) return '高 · 字段都对得上'
    if (pct >= 40) return '中 · 部分对得上'
    if (pct >= 1) return '低 · 少数对得上'
    return '硬性条件不满足'
  }

  var api = {
    items: items,
    score: score,
    tier: tierOf,
    tierLabel: tierLabel,
    RELEVANT: RELEVANT
  }

  global.TRIAL_MATCH = api
  global.SeizureTrialMatch = api
})(typeof window !== 'undefined' ? window : globalThis)
