/* 小定惊宝 SeizurePal · 癫痫持续状态 / 肿瘤相关惊厥急症演示数据（prototypes/v0.1 & SQLite 唯一同源种子）
 * 诚实声明：0 患者/家属访谈 · 0 临床审核；以下两套家属代记档案（赵建国、李敏）均为严格对齐 ILAE / AES / NCCN CNS 指南的虚构合成随访示例。
 * 核心病种特异性特征：
 *   1. 4 组 8 项核心指标：最长单次发作持续时长（min）、每周发作频次、ASM 血药谷浓度（左乙拉西坦/丙戊酸）、血钠（Na+）、血钙（Ca2+）、血镁（Mg2+）、ALT、血小板（PLT）；
 *   2. 双红线与急救红旗：发作 ≥5 分钟（T1 阈值）即刻急救红旗＋发作期严禁撬牙塞物按压肢体与酶诱导型 ASM（苯妥英/卡马西平）干扰靶向化疗代谢双红线；
 *   3. 院前急救时间轴（侧卧位通气-计时录像-院前/急诊二线用药）与 ASM 规律服药泳道；
 *   4. 固定出口：「这一句需要问你的医生。」
 */
;(function (global) {
  'use strict'

  var TODAY = '2026-11-28'

  var METRIC_GROUPS = [
    { key: 'seizure_dynamics', title: '1. 发作动力学与持续状态监测' },
    { key: 'asm_monitoring', title: '2. 抗癫痫药血药浓度与依从监测' },
    { key: 'electrolyte_crisis', title: '3. 电解质急症危急值排查' },
    { key: 'toxicity_safety', title: '4. 肝功能与骨髓毒性防线' }
  ]

  var METRIC_DEFS = [
    /* 组 1：发作动力学与持续状态监测 */
    {
      key: 'SEIZURE_MAX_DURATION',
      title: '最长单次发作持续时长（min）',
      shortTitle: '单次发作持续时长',
      category: 'seizure_dynamics',
      unit: 'min',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#c53030',
      ctcaeTerm: 'Seizure duration',
      note: '单次发作持续时间（分钟）；≥5 分钟触碰 ILAE 惊厥性持续状态 T1 阈值，必须即刻急救！'
    },
    {
      key: 'SEIZURE_WEEKLY_FREQ',
      title: '每周发作频次（次/周）',
      shortTitle: '每周发作频次',
      category: 'seizure_dynamics',
      unit: '次/周',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#dd6b20',
      ctcaeTerm: 'Seizure frequency',
      note: '自然周内累计惊厥与强直阵挛发作总次数；连续发作间期意识未恢复提示持续状态高危。'
    },
    {
      key: 'SEIZURE_SEVERITY_GRADE',
      title: '发作严重度分档（1–4 级散点）',
      shortTitle: '发作严重度分档',
      category: 'seizure_dynamics',
      unit: '级',
      decimals: 0,
      chartMode: 'dots',
      changeMode: 'abs',
      color: '#e53e3e',
      ctcaeTerm: 'Seizure severity grade',
      note: '1级局灶无意识丧失 / 2级局灶伴意识障碍 / 3级全面强直阵挛 / 4级持续状态（≥5min或连发）。'
    },
    {
      key: 'RESCUE_TIMELINE_GRADE',
      title: '急救处置节点分级（1–4 级散点）',
      shortTitle: '急救处置节点分级',
      category: 'seizure_dynamics',
      unit: '级',
      decimals: 0,
      chartMode: 'dots',
      changeMode: 'abs',
      color: '#d69e2e',
      ctcaeTerm: 'Rescue timeline step',
      note: '1级侧卧通气防窒息 / 2级看表录像禁塞物 / 3级备车呼叫120 / 4级急救一线地西泮与二线负荷。'
    },

    /* 组 2：抗癫痫药血药浓度与依从监测 */
    {
      key: 'LEVETIRACETAM_TROUGH',
      title: '左乙拉西坦血药谷浓度（μg/mL）',
      shortTitle: '左乙拉西坦谷浓度',
      category: 'asm_monitoring',
      unit: 'μg/mL',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#319795',
      ctcaeTerm: 'Levetiracetam therapeutic window',
      note: '非酶诱导型一线 ASM；临床参考治疗窗 12.0–46.0 μg/mL，晨起服药前采血。'
    },
    {
      key: 'VALPROATE_TROUGH',
      title: '丙戊酸血药谷浓度（μg/mL）',
      shortTitle: '丙戊酸谷浓度',
      category: 'asm_monitoring',
      unit: 'μg/mL',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#2b6cb0',
      ctcaeTerm: 'Valproate therapeutic window',
      note: '广谱抗癫痫药；临床参考治疗窗 50.0–100.0 μg/mL，需警惕肝损与血小板抑制。'
    },
    {
      key: 'ASM_ADHERENCE_GRADE',
      title: 'ASM 规律服药评级（1–3 级散点）',
      shortTitle: '规律服药依从评级',
      category: 'asm_monitoring',
      unit: '级',
      decimals: 0,
      chartMode: 'dots',
      changeMode: 'abs',
      color: '#38a169',
      ctcaeTerm: 'Medication adherence',
      note: '1级按时足量（bid间隔12h） / 2级偶发漏服已补 / 3级擅自换药或漏服导致发作红旗。'
    },

    /* 组 3：电解质急症危急值排查 */
    {
      key: 'SERUM_SODIUM',
      title: '血清钠离子浓度（Na+）',
      shortTitle: '血钠 (Na+)',
      category: 'electrolyte_crisis',
      unit: 'mmol/L',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#805ad5',
      ctcaeTerm: 'Hyponatremia',
      note: '正常 135.0–145.0 mmol/L；低钠（<125 mmol/L）极易诱发惊厥与急性脑水肿加重。'
    },
    {
      key: 'SERUM_CALCIUM',
      title: '血清总钙浓度（Ca2+）',
      shortTitle: '血钙 (Ca2+)',
      category: 'electrolyte_crisis',
      unit: 'mmol/L',
      decimals: 2,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#b7791f',
      ctcaeTerm: 'Hypocalcemia',
      note: '正常 2.15–2.55 mmol/L；低钙（<1.75 mmol/L）易致神经肌肉兴奋性过高、手足搐搦与抽搐。'
    },
    {
      key: 'SERUM_MAGNESIUM',
      title: '血清镁离子浓度（Mg2+）',
      shortTitle: '血镁 (Mg2+)',
      category: 'electrolyte_crisis',
      unit: 'mmol/L',
      decimals: 2,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#4a5568',
      ctcaeTerm: 'Hypomagnesemia',
      note: '正常 0.75–1.02 mmol/L；低镁（<0.50 mmol/L）可加重难治性抽搐并使补钙纠钠无效。'
    },

    /* 组 4：肝功能与骨髓毒性防线 */
    {
      key: 'ALT_LEVEL',
      title: '丙氨酸氨基转移酶（ALT）',
      shortTitle: 'ALT 肝转氨酶',
      category: 'toxicity_safety',
      unit: 'U/L',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#9b2c2c',
      ctcaeTerm: 'Alanine aminotransferase increased',
      note: '正常 7–40 U/L；用于评估抗癫痫药（尤其是丙戊酸）与化疗药共同诱导的肝损伤。'
    },
    {
      key: 'PLATELET_COUNT',
      title: '外周血血小板计数（PLT）',
      shortTitle: '血小板 (PLT)',
      category: 'toxicity_safety',
      unit: '×10⁹/L',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#1a365d',
      ctcaeTerm: 'Platelet count decreased',
      note: '正常 125–350 ×10⁹/L；化疗或丙戊酸致 PLT <50×10⁹/L 时剧烈抽搐伴颅内出血高危！'
    }
  ]

  var profiles = [
    /* 档案 A：赵建国（脑胶质瘤术后伴惊厥与持续状态风险） */
    {
      id: 'profile-a',
      name: '赵建国',
      age: 56,
      meta: '56岁男 · 右额叶脑胶质瘤术后伴惊厥 · 左乙拉西坦+丙戊酸 · 家属代记',
      headline: '右额叶胶质瘤术后 4 个月；近两周发作时长已缩短至 1.5 分钟以内，左乙拉西坦与丙戊酸谷浓度均在有效治疗窗，低钠血症已纠正。',
      anchorDate: '2026-08-15',
      anchorLabel: '脑胶质瘤术后首次惊厥发作与规律抗癫痫药物随访起点',
      actionPlan: '遵医嘱每日早晚 8 点规律服用左乙拉西坦 750mg bid + 丙戊酸钠缓释片 500mg bid；严禁漏服，若发作持续超过 5 分钟立即呼叫 120 急救；每月复查血常规、电解质与血药谷浓度。',
      dashKeys: ['SEIZURE_MAX_DURATION', 'SEIZURE_WEEKLY_FREQ', 'LEVETIRACETAM_TROUGH', 'VALPROATE_TROUGH', 'SERUM_SODIUM', 'SERUM_CALCIUM', 'ALT_LEVEL', 'PLATELET_COUNT'],
      sectionTitles: {
        seizure_dynamics: '发作动力学与持续状态监测',
        asm_monitoring: '抗癫痫药血药浓度与依从监测',
        electrolyte_crisis: '电解质急症危急值排查',
        toxicity_safety: '肝功能与骨髓毒性防线'
      },
      groupTitles: {
        seizure_dynamics: '1. 发作动力学与持续状态监测',
        asm_monitoring: '2. 抗癫痫药血药浓度与依从监测',
        electrolyte_crisis: '3. 电解质急症危急值排查',
        toxicity_safety: '4. 肝功能与骨髓毒性防线'
      },
      seizureRecord: {
        primaryCancerType: '右额叶多形性胶质母细胞瘤（GBM，IDH 野生型）术后',
        ddiScreenText: '无酶诱导相互作用（未选用苯妥英/卡马西平，与替莫唑胺化疗无代谢干扰）',
        asmRegimenText: '左乙拉西坦片 750mg bid + 丙戊酸钠缓释片 500mg bid',
        seizureHistoryText: '术后 2 个月曾发生单次发作持续 6 分钟（触发 T1 急救，急诊静脉安定终止）；经调整 ASM 后近 1 个月无 >2 分钟发作。'
      },
      labs: [
        /* 发作时长 (min) */
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-09-10', value: 6.2, note: '持续 6分12秒，触发 T1 红旗，120 急救送医静脉地西泮终止' },
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-09-28', value: 3.5, note: '单次持续 3分30秒，家属侧卧位通气，未塞牙' },
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-10-20', value: 2.1, note: '左上肢局灶阵挛 2分06秒，意识清晰' },
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-11-15', value: 1.2, note: '眼球偏斜震颤 1分10秒自行缓解' },
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-11-28', value: 0.8, note: '轻度口角抽动 48秒终止' },

        /* 每周发作频次 (次/周) */
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-09-10', value: 4, note: '当周发作 4 次，含 1 次持续状态' },
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-09-28', value: 3, note: '发作 3 次' },
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-10-20', value: 2, note: '发作 2 次' },
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-11-15', value: 1, note: '发作 1 次' },
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-11-28', value: 0, note: '本周 0 次发作' },

        /* 左乙拉西坦谷浓度 (μg/mL) */
        { metricKey: 'LEVETIRACETAM_TROUGH', date: '2026-09-12', value: 14.2, note: '500mg bid 下谷浓度偏低' },
        { metricKey: 'LEVETIRACETAM_TROUGH', date: '2026-10-02', value: 26.5, note: '调至 750mg bid 稳态达标' },
        { metricKey: 'LEVETIRACETAM_TROUGH', date: '2026-10-25', value: 29.8, note: '谷浓度平稳' },
        { metricKey: 'LEVETIRACETAM_TROUGH', date: '2026-11-26', value: 31.4, note: '处于 12–46 黄金治疗窗' },

        /* 丙戊酸谷浓度 (μg/mL) */
        { metricKey: 'VALPROATE_TROUGH', date: '2026-09-12', value: 45.0, note: '略低于 50 μg/mL 窗下限' },
        { metricKey: 'VALPROATE_TROUGH', date: '2026-10-02', value: 68.2, note: '达标 50–100 μg/mL 稳态窗' },
        { metricKey: 'VALPROATE_TROUGH', date: '2026-10-25', value: 72.1, note: '谷浓度良好' },
        { metricKey: 'VALPROATE_TROUGH', date: '2026-11-26', value: 70.5, note: '维持 70 μg/mL 良好水准' },

        /* 血钠 (mmol/L) */
        { metricKey: 'SERUM_SODIUM', date: '2026-09-10', value: 124.5, note: '危急值！低钠血症诱发持续状态，静滴高渗盐水' },
        { metricKey: 'SERUM_SODIUM', date: '2026-09-15', value: 133.0, note: '纠正中' },
        { metricKey: 'SERUM_SODIUM', date: '2026-10-02', value: 137.8, note: '恢复正常范围' },
        { metricKey: 'SERUM_SODIUM', date: '2026-11-26', value: 139.2, note: '电解质平稳' },

        /* 血钙 (mmol/L) */
        { metricKey: 'SERUM_CALCIUM', date: '2026-09-10', value: 2.12, note: '轻度偏低' },
        { metricKey: 'SERUM_CALCIUM', date: '2026-10-02', value: 2.28, note: '正常' },
        { metricKey: 'SERUM_CALCIUM', date: '2026-11-26', value: 2.32, note: '正常' },

        /* 血镁 (mmol/L) */
        { metricKey: 'SERUM_MAGNESIUM', date: '2026-09-10', value: 0.72, note: '轻度偏低' },
        { metricKey: 'SERUM_MAGNESIUM', date: '2026-10-02', value: 0.88, note: '正常' },
        { metricKey: 'SERUM_MAGNESIUM', date: '2026-11-26', value: 0.91, note: '正常' },

        /* ALT (U/L) */
        { metricKey: 'ALT_LEVEL', date: '2026-09-10', value: 28, note: '正常' },
        { metricKey: 'ALT_LEVEL', date: '2026-10-02', value: 36, note: '轻度波动，<40 U/L' },
        { metricKey: 'ALT_LEVEL', date: '2026-11-26', value: 32, note: '肝功能安全' },

        /* PLT (×10^9/L) */
        { metricKey: 'PLATELET_COUNT', date: '2026-09-10', value: 185, note: '正常' },
        { metricKey: 'PLATELET_COUNT', date: '2026-10-02', value: 168, note: '替莫唑胺化疗后略降' },
        { metricKey: 'PLATELET_COUNT', date: '2026-11-26', value: 176, note: '维持在 100 以上安全区' },

        /* 离散散点 */
        { metricKey: 'SEIZURE_SEVERITY_GRADE', date: '2026-09-10', value: 4, note: '4级持续状态（>5min）' },
        { metricKey: 'SEIZURE_SEVERITY_GRADE', date: '2026-09-28', value: 3, note: '3级全面强直阵挛（3.5min）' },
        { metricKey: 'SEIZURE_SEVERITY_GRADE', date: '2026-10-20', value: 2, note: '2级局灶失意（2.1min）' },
        { metricKey: 'SEIZURE_SEVERITY_GRADE', date: '2026-11-15', value: 1, note: '1级局灶无失意（1.2min）' },

        { metricKey: 'RESCUE_TIMELINE_GRADE', date: '2026-09-10', value: 4, note: '4级启动绿色通道急诊给药' },
        { metricKey: 'RESCUE_TIMELINE_GRADE', date: '2026-09-28', value: 2, note: '2级看表计时录像' },
        { metricKey: 'RESCUE_TIMELINE_GRADE', date: '2026-10-20', value: 2, note: '2级看表计时录像' },
        { metricKey: 'RESCUE_TIMELINE_GRADE', date: '2026-11-15', value: 1, note: '1级侧卧通气防窒息' },

        { metricKey: 'ASM_ADHERENCE_GRADE', date: '2026-09-10', value: 2, note: '2级漏服一次晚药诱发发作' },
        { metricKey: 'ASM_ADHERENCE_GRADE', date: '2026-10-02', value: 1, note: '1级使用闹钟准时足量服药' },
        { metricKey: 'ASM_ADHERENCE_GRADE', date: '2026-10-25', value: 1, note: '1级规律服药无漏服' },
        { metricKey: 'ASM_ADHERENCE_GRADE', date: '2026-11-26', value: 1, note: '1级规律服药无漏服' }
      ],
      seizureLogs: [
        {
          occurredAt: '2026-09-10 14:20',
          durationMin: 6.2,
          seizureSemiology: '突发双眼向右上方凝视，四肢强直阵挛伴牙关紧闭、面色青紫发绀',
          triggerFactor: '前夜因胃部不适漏服晚间抗癫痫药，化疗期大量饮水导致低钠（Na+ 124.5）',
          isCluster: true,
          clusterIntervalMin: 15,
          consciousnessRecovered: false,
          emergencyNotified: true,
          videoRecorded: true,
          note: '持续达 6 分 12 秒，家属果断侧卧防窒息并呼叫 120，未撬牙未塞毛巾，急诊静脉地西泮 10mg 终止发作。'
        },
        {
          occurredAt: '2026-09-28 09:15',
          durationMin: 3.5,
          seizureSemiology: '右侧上肢节律性抽动，神志模糊，持续约 3 分钟后自行缓解',
          triggerFactor: '轻度疲劳，无发热',
          isCluster: false,
          clusterIntervalMin: null,
          consciousnessRecovered: true,
          emergencyNotified: false,
          videoRecorded: true,
          note: '家属立即手机看表录像，平卧侧头解开衣扣，3 分半终止，意识在 10 分钟内恢复。'
        },
        {
          occurredAt: '2026-10-20 16:40',
          durationMin: 2.1,
          seizureSemiology: '右上肢麻木抽搐，言语略含糊，未累及双下肢',
          triggerFactor: '无明显诱因',
          isCluster: false,
          clusterIntervalMin: null,
          consciousnessRecovered: true,
          emergencyNotified: false,
          videoRecorded: true,
          note: '发作时能点头回应，2 分钟终止。'
        },
        {
          occurredAt: '2026-11-15 08:30',
          durationMin: 1.2,
          seizureSemiology: '口角轻微抽动伴右手发抖，持续 1 分钟自行停止',
          triggerFactor: '晨起起床稍急',
          isCluster: false,
          clusterIntervalMin: null,
          consciousnessRecovered: true,
          emergencyNotified: false,
          videoRecorded: false,
          note: '发作微弱，家属记录在日志中。'
        }
      ],
      asmLogs: [
        {
          drugName: '左乙拉西坦片（开浦兰）',
          dosageMg: 750,
          route: '口服',
          freqText: '每日两次（早晚 8:00）',
          startedOn: '2026-09-12',
          endedOn: null,
          isEnzymeInducing: false,
          complianceStatus: '规律准时服药（闹钟提醒）',
          note: '由原 500mg bid 增量至 750mg bid，非酶诱导型 ASM，不影响替莫唑胺代谢。'
        },
        {
          drugName: '丙戊酸钠缓释片（德巴金）',
          dosageMg: 500,
          route: '口服',
          freqText: '每日两次（早晚 8:00）',
          startedOn: '2026-08-18',
          endedOn: null,
          isEnzymeInducing: false,
          complianceStatus: '规律准时服药',
          note: '广谱控制阵挛发作，定期监测肝功 ALT 与血小板。'
        }
      ],
      asmConcLogs: [
        {
          drugName: '左乙拉西坦',
          sampledAt: '2026-11-26 07:30',
          troughValue: 31.4,
          unit: 'μg/mL',
          referenceWindow: '12.0–46.0 μg/mL（有效治疗窗）',
          note: '清晨服药前空腹采血，稳态血药谷浓度良好。'
        },
        {
          drugName: '丙戊酸',
          sampledAt: '2026-11-26 07:30',
          troughValue: 70.5,
          unit: 'μg/mL',
          referenceWindow: '50.0–100.0 μg/mL（有效治疗窗）',
          note: '处于 70 μg/mL 理想治疗窗中段。'
        }
      ],
      redFlagLogs: [
        {
          triggeredAt: '2026-09-10 14:20',
          t1Exceeded: true,
          continuousUnconscious: true,
          call120At: '2026-09-10 14:25',
          hospitalArrivedAt: '2026-09-10 14:38',
          rescueDrugGiven: '静脉地西泮 10mg + 静脉左乙拉西坦 2000mg 负荷静滴',
          outcomeNote: '触碰 T1（>5min）阈值急诊送医，救护车急诊通道成功终止抽搐，收住神内重症观察 24 小时，无脑水肿加重。'
        }
      ],
      rescueLogs: [
        {
          stepMinuteRange: '0–1 分钟',
          actionTaken: '就地平卧，头偏向一侧（侧卧位），解开领口扣子，迅速清理口角唾液防误吸。',
          positionCleared: true,
          timerVideoKept: true,
          foreignObjectAvoided: true,
          physicalRestraintAvoided: true,
          rescueAgentText: '暂不用药（现场家属物理防窒息）'
        },
        {
          stepMinuteRange: '1–3 分钟',
          actionTaken: '看表掐秒计时，拿出手机拍摄患者面部与肢体抽搐视频供医生确诊发作类型；严禁撬牙、严禁塞物、严禁掐人中、严禁按压肢体！',
          positionCleared: true,
          timerVideoKept: true,
          foreignObjectAvoided: true,
          physicalRestraintAvoided: true,
          rescueAgentText: '准备就绪'
        },
        {
          stepMinuteRange: '3–5 分钟',
          actionTaken: '发作未见停止趋势，立即拨打 120 呼救并讲明「脑肿瘤患者抽搐已超 3 分钟」；备好病历医保卡与抗癌抗癫痫药盒。',
          positionCleared: true,
          timerVideoKept: true,
          foreignObjectAvoided: true,
          physicalRestraintAvoided: true,
          rescueAgentText: '呼叫 120 待命'
        },
        {
          stepMinuteRange: '≥5 分钟（T1 阈值）',
          actionTaken: '触发癫痫持续状态红旗！急救人员到场或绿色通道静脉给药（一线静脉安定/咪达唑仑，二线左乙拉西坦/丙戊酸钠静脉负荷）。',
          positionCleared: true,
          timerVideoKept: true,
          foreignObjectAvoided: true,
          physicalRestraintAvoided: true,
          rescueAgentText: '静脉地西泮 10mg + 二线负荷'
        }
      ],
      electrolyteLogs: [
        {
          sampledOn: '2026-09-10',
          sodiumVal: 124.5,
          calciumVal: 2.12,
          magnesiumVal: 0.72,
          potassiumVal: 3.8,
          correctionAction: '3% 氯化钠高渗盐水缓慢泵入纠正',
          note: '重度低钠血症（SIADH 可能，化疗后稀释性低钠），为诱发本次持续状态主要诱因。'
        },
        {
          sampledOn: '2026-11-26',
          sodiumVal: 139.2,
          calciumVal: 2.32,
          magnesiumVal: 0.91,
          potassiumVal: 4.2,
          correctionAction: '口服食盐胶囊日常维持',
          note: '电解质全部在安全范围，神经细胞膜电位平稳。'
        }
      ],
      toxicityLogs: [
        {
          sampledOn: '2026-09-10',
          altVal: 28,
          astVal: 24,
          pltVal: 185,
          wbcVal: 5.6,
          hbVal: 132,
          note: '急诊入院急查基线'
        },
        {
          sampledOn: '2026-11-26',
          altVal: 32,
          astVal: 29,
          pltVal: 176,
          wbcVal: 4.8,
          hbVal: 128,
          note: '复查肝功能正常，血小板无下降趋势。'
        }
      ],
      eegLogs: [
        {
          examDate: '2026-09-12',
          examType: '长程视频脑电图（24h V-EEG）',
          findingSummary: '右侧额颞区见局灶性中-高波幅尖波、棘慢波周期性发放；背景节律基本对称。',
          epileptiformDischarge: '局灶性尖慢波发放（右额叶）',
          lesionLocation: '右额叶术区周围脑组织水肿区',
          note: '未见持续性广泛性癫痫样放电，提示局灶起始继发双侧强直阵挛。'
        }
      ],
      oncologyLogs: [
        {
          primaryCancerType: '脑胶质瘤（右额叶多形性胶质母细胞瘤 GBM，WHO 4级）',
          intracranialLesionType: '术后肿瘤床周围水肿软化灶',
          systemicTreatment: '替莫唑胺（TMZ）口服化疗同步放疗维持',
          targetedAgentName: '无靶向药（目前单用 TMZ 化疗）',
          ddiScreenStatus: '已筛查确认：左乙拉西坦+丙戊酸不诱导 CYP3A4，不影响替莫唑胺药代。',
          note: '恪守双红线，未用苯妥英钠，避免肝药酶代谢冲突。'
        }
      ],
      hospitals: [
        {
          name: '天坛神经医学中心',
          dept: '神经肿瘤病区与癫痫急重症专科门诊',
          phone: '010-59978888',
          room: '门诊楼 4 层 12 诊室',
          note: '每月 1 次复诊开药与谷浓度监测'
        }
      ],
      feelings: [
        {
          date: '2026-09-11',
          emoji: '😰',
          note: '9月10号那次发作持续了整整 6 分钟，看着老赵脸色发紫嘴唇发青，真是吓破了胆，幸亏叫了救护车。医生强调千万不能撬牙塞毛巾，以前不懂差点做错，以后必须守死 5 分钟急救红线。'
        },
        {
          date: '2026-11-26',
          emoji: '😌',
          note: '换了 750mg 开浦兰加德巴金两个月了，今天查谷浓度全都在标准窗里，这一个月一次大抽搐都没有过。每天闹钟响了盯他吃药，踏实多了。'
        }
      ],
      visitPrep: [
        {
          q: '下次替莫唑胺化疗周期开始时，丙戊酸的用量是否需要根据血小板做预防性调整？',
          a: '门诊复诊时带上近 3 次血小板检验单，请神内与肿瘤科医生协同评估。',
          cat: 'emergency_plan'
        },
        {
          q: '家属随身携带咪达唑仑鼻喷雾剂作为院前紧急阻断的处方指征与操作培训？',
          a: '待主诊医生评估急救处方，学习 3 分钟未停时的鼻腔喷药流程。',
          cat: 'emergency_plan'
        }
      ]
    },

    /* 档案 B：李敏（肺腺癌脑多发转移伴惊厥发作） */
    {
      id: 'profile-b',
      name: '李敏',
      age: 48,
      meta: '48岁女 · 肺腺癌脑多发转移伴惊厥发作 · 奥希替尼+左乙拉西坦 · 家属代记',
      headline: '肺腺癌脑多发转移靶向治疗第 6 个月；严格避开酶诱导型 ASM 红线，单药左乙拉西坦控制良好，已 4 周无惊厥发作，血小板与转氨酶稳定。',
      anchorDate: '2026-06-10',
      anchorLabel: '肺腺癌脑转移初诊伴惊厥发作随访起点',
      actionPlan: '奥希替尼 80mg qd + 左乙拉西坦 500mg bid；严禁擅自使用苯妥英钠/卡马西平以防降低奥希替尼血药浓度；发作期严格防窒息，禁撬牙按肢。',
      dashKeys: ['SEIZURE_MAX_DURATION', 'SEIZURE_WEEKLY_FREQ', 'LEVETIRACETAM_TROUGH', 'SERUM_SODIUM', 'ALT_LEVEL', 'PLATELET_COUNT'],
      sectionTitles: {
        seizure_dynamics: '发作动力学与持续状态监测',
        asm_monitoring: '抗癫痫药血药浓度与依从监测',
        electrolyte_crisis: '电解质急症危急值排查',
        toxicity_safety: '肝功能与骨髓毒性防线'
      },
      groupTitles: {
        seizure_dynamics: '1. 发作动力学与持续状态监测',
        asm_monitoring: '2. 抗癫痫药血药浓度与依从监测',
        electrolyte_crisis: '3. 电解质急症危急值排查',
        toxicity_safety: '4. 肝功能与骨髓毒性防线'
      },
      seizureRecord: {
        primaryCancerType: '肺腺癌（EGFR 21 突变 L858R）合并脑多发转移',
        ddiScreenText: '严格遵守红线：避开苯妥英/卡马西平，奥希替尼与左乙拉西坦零药代相互作用',
        asmRegimenText: '左乙拉西坦片 500mg bid',
        seizureHistoryText: '初诊时曾有 1 次持续 4 分钟的强直阵挛发作；靶向药脑病灶缩小加规律服药后控制良好。'
      },
      labs: [
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-06-10', value: 4.1, note: '初发抽搐 4分06秒' },
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-08-15', value: 1.5, note: '局灶失意发作 1分30秒' },
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-10-10', value: 0.6, note: '口周发紧 35秒终止' },
        { metricKey: 'SEIZURE_MAX_DURATION', date: '2026-11-20', value: 0.0, note: '全月 0 发作' },

        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-06-10', value: 2, note: '初诊当周发作 2 次' },
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-08-15', value: 1, note: '当周发作 1 次' },
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-10-10', value: 0, note: '0 次' },
        { metricKey: 'SEIZURE_WEEKLY_FREQ', date: '2026-11-20', value: 0, note: '0 次' },

        { metricKey: 'LEVETIRACETAM_TROUGH', date: '2026-07-05', value: 18.5, note: '500mg bid 谷浓度达标' },
        { metricKey: 'LEVETIRACETAM_TROUGH', date: '2026-09-18', value: 22.1, note: '谷浓度稳定' },
        { metricKey: 'LEVETIRACETAM_TROUGH', date: '2026-11-20', value: 24.3, note: '治疗窗良好' },

        { metricKey: 'SERUM_SODIUM', date: '2026-06-10', value: 136.2, note: '正常' },
        { metricKey: 'SERUM_SODIUM', date: '2026-09-18', value: 138.5, note: '正常' },
        { metricKey: 'SERUM_SODIUM', date: '2026-11-20', value: 140.1, note: '正常' },

        { metricKey: 'ALT_LEVEL', date: '2026-06-10', value: 22, note: '正常' },
        { metricKey: 'ALT_LEVEL', date: '2026-09-18', value: 25, note: '正常' },
        { metricKey: 'ALT_LEVEL', date: '2026-11-20', value: 21, note: '正常' },

        { metricKey: 'PLATELET_COUNT', date: '2026-06-10', value: 220, note: '正常' },
        { metricKey: 'PLATELET_COUNT', date: '2026-09-18', value: 205, note: '正常' },
        { metricKey: 'PLATELET_COUNT', date: '2026-11-20', value: 215, note: '正常' },

        { metricKey: 'SEIZURE_SEVERITY_GRADE', date: '2026-06-10', value: 3, note: '3级全面强直阵挛（4min）' },
        { metricKey: 'SEIZURE_SEVERITY_GRADE', date: '2026-08-15', value: 2, note: '2级局灶失意（1.5min）' },
        { metricKey: 'SEIZURE_SEVERITY_GRADE', date: '2026-10-10', value: 1, note: '1级先兆未扩散（0.6min）' },

        { metricKey: 'RESCUE_TIMELINE_GRADE', date: '2026-06-10', value: 3, note: '3级拨打120送医' },
        { metricKey: 'RESCUE_TIMELINE_GRADE', date: '2026-08-15', value: 2, note: '2级看表掐秒' },
        { metricKey: 'RESCUE_TIMELINE_GRADE', date: '2026-10-10', value: 1, note: '1级侧卧通气' },

        { metricKey: 'ASM_ADHERENCE_GRADE', date: '2026-07-05', value: 1, note: '1级每日早晚按时服药' },
        { metricKey: 'ASM_ADHERENCE_GRADE', date: '2026-09-18', value: 1, note: '1级规律服药无漏服' },
        { metricKey: 'ASM_ADHERENCE_GRADE', date: '2026-11-20', value: 1, note: '1级规律服药无漏服' }
      ],
      seizureLogs: [
        {
          occurredAt: '2026-06-10 11:30',
          durationMin: 4.1,
          seizureSemiology: '右侧肢体麻木后突发意识丧失伴四肢抽动、口角流涎',
          triggerFactor: '肺腺癌脑转移初诊前病灶刺激',
          isCluster: false,
          clusterIntervalMin: null,
          consciousnessRecovered: true,
          emergencyNotified: true,
          videoRecorded: false,
          note: '持续 4 分钟自行停止，家属未塞牙，随后送急诊查出脑转移，开始奥希替尼+左乙拉西坦治疗。'
        }
      ],
      asmLogs: [
        {
          drugName: '左乙拉西坦片（开浦兰）',
          dosageMg: 500,
          route: '口服',
          freqText: '每日两次（早晚 8:00）',
          startedOn: '2026-06-12',
          endedOn: null,
          isEnzymeInducing: false,
          complianceStatus: '规律准时服药',
          note: '单药控制优良，恪守避开酶诱导药红线，与奥希替尼靶向药无 CYP3A4 相互作用。'
        }
      ],
      asmConcLogs: [
        {
          drugName: '左乙拉西坦',
          sampledAt: '2026-11-20 08:00',
          troughValue: 24.3,
          unit: 'μg/mL',
          referenceWindow: '12.0–46.0 μg/mL（有效治疗窗）',
          note: '空腹谷浓度 24.3 μg/mL，平稳达标。'
        }
      ],
      redFlagLogs: [],
      rescueLogs: [
        {
          stepMinuteRange: '0–1 分钟',
          actionTaken: '就地平卧侧头解衣领，保持气道畅通，严禁塞入毛巾压舌板。',
          positionCleared: true,
          timerVideoKept: true,
          foreignObjectAvoided: true,
          physicalRestraintAvoided: true,
          rescueAgentText: '现场侧卧物理防窒息'
        },
        {
          stepMinuteRange: '1–3 分钟',
          actionTaken: '掐秒录像，严禁按压肢体，观察眼球与抽动方向。',
          positionCleared: true,
          timerVideoKept: true,
          foreignObjectAvoided: true,
          physicalRestraintAvoided: true,
          rescueAgentText: '看表记录'
        }
      ],
      electrolyteLogs: [
        {
          sampledOn: '2026-11-20',
          sodiumVal: 140.1,
          calciumVal: 2.35,
          magnesiumVal: 0.92,
          potassiumVal: 4.1,
          correctionAction: '正常饮食',
          note: '电解质指标全面正常'
        }
      ],
      toxicityLogs: [
        {
          sampledOn: '2026-11-20',
          altVal: 21,
          astVal: 22,
          pltVal: 215,
          wbcVal: 5.2,
          hbVal: 130,
          note: '肝功能与血常规正常'
        }
      ],
      eegLogs: [
        {
          examDate: '2026-08-10',
          examType: '常规脑电图',
          findingSummary: '双侧额枕区背景节律正常，未见局灶性棘波放电。',
          epileptiformDischarge: '未见明显痫样放电',
          lesionLocation: '左顶枕部脑转移瘤靶向治疗后缩小坏死',
          note: '随访复查脑电图明显好转。'
        }
      ],
      oncologyLogs: [
        {
          primaryCancerType: '肺腺癌脑多发转移（EGFR L858R 突变）',
          intracranialLesionType: '左顶枕部、右额叶多发微小转移灶',
          systemicTreatment: '甲磺酸奥希替尼片 80mg 口服 qd',
          targetedAgentName: '奥希替尼（三代 EGFR-TKI）',
          ddiScreenStatus: '已筛查确认：左乙拉西坦零酶诱导，奥希替尼血药浓度不受影响。',
          note: '脑部病灶持续维持部分缓解（PR）状态。'
        }
      ],
      hospitals: [
        {
          name: '国家癌症中心 / 肿瘤医院',
          dept: '胸部肿瘤内科与脑转移综合门诊',
          phone: '010-87788114',
          room: '门诊楼 5 层 3 号诊室',
          note: '每 8 周复查胸脑增强核磁'
        }
      ],
      feelings: [
        {
          date: '2026-11-20',
          emoji: '😊',
          note: '今天复查核磁，医生说脑子里几个转移小结节都缩得差不多了，开浦兰一直吃得好，好几个月没抽过了。医生特意表扬我们没私自买苯妥英吃，说要是吃了奥希替尼就白吃了。真是万幸！'
        }
      ],
      visitPrep: [
        {
          q: '下次头部增强核磁复查时间安排？左乙拉西坦是否维持目前 500mg bid？',
          a: '肿瘤脑转移稳定期继续维持左乙拉西坦 500mg bid，8周后按期做增强 MRI。',
          cat: 'emergency_plan'
        }
      ]
    }
  ]

  var api = {
    TODAY: TODAY,
    METRIC_GROUPS: METRIC_GROUPS,
    METRIC_DEFS: METRIC_DEFS,
    profiles: profiles
  }

  global.DEMO_DATA = api
  global.SeizureDemoData = api
})(typeof window !== 'undefined' ? window : globalThis)
