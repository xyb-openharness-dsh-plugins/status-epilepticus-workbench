/* 36 号 · 疾病概要（癫痫持续状态 / 肿瘤相关惊厥急症 Status Epilepticus · 小定惊宝 SeizurePal · CX-014F）
 * 四段固定顺序：definition → evidence → landscape → trend
 * 仅陈述公开指南与实采事实，不作诊断或个体推荐。 */
window.DISEASE_PRIMER = {
  disease: '癫痫持续状态与肿瘤相关惊厥急症（Status Epilepticus / BTRE · ICD-10: G41 / G40）',
  brand: '小定惊宝 SeizurePal',
  updated: '2026-11-28',
  disclaimer: '本概要基于公开医学指南与本地整理资料撰写（当前 0 患者访谈 · 0 临床审核），仅供脑肿瘤/脑转移瘤或肿瘤代谢性脑病相关惊厥与癫痫持续状态患者及家属复诊沟通准备，不构成诊断或处方推荐。急救红旗警示：发作持续时间 ≥5 分钟（T1 阈值）或短时间内连续发作且两次发作间期意识未恢复，极可能已进入癫痫持续状态，请立即拨打 120 急救送医！',
  sections: [
    {
      id: 'definition',
      title: '1. 定义、T1 急救红旗与双红线防守',
      intro: '癫痫持续状态（Status Epilepticus, SE）是指一次发作持续超过特定时间阈值，或两次以上发作间期意识未完全恢复的神经重症急症。根据国际抗癫痫联盟（ILAE）定义，惊厥性癫痫持续状态（GCSE）的 T1 抢救阈值为 5 分钟（超过 5 分钟通常不能自行终止且神经元损伤机制启动），T2 阈值为 30 分钟（神经元不可逆凋亡及全身并发症急剧升高）。脑胶质瘤、脑膜转移、肺癌/乳腺癌脑多发转移及放化疗后代谢异常是肿瘤患者并发惊厥急症的高发背景。',
      points: [
        '首屏急救红旗：发作持续 ≥5 分钟（T1 阈值）或连发发作意识未完全恢复，必须立刻呼叫 120 绿色通道送医，严禁拖延等待发作自行终止。',
        '发作期处置双红线（严禁撬牙塞物按压肢体）：严禁强行撬开牙齿、塞入毛巾/压舌板/手指、强行掐人中，严禁强力按压制动抽搐肢体（易致牙齿折断滑入气道窒息、下颌脱位与四肢长骨骨折）。现场正确做法是平卧将头偏向一侧（侧卧位），解开衣领颈扣，保持气道通畅，守候在旁看表计时并用手机拍摄发作录像。',
        '抗癌药物相互作用红线（禁擅用酶诱导型抗癫痫药）：肿瘤患者合并惊厥时，严禁自行换用或擅自增加强酶诱导型抗癫痫药（如苯妥英钠 Phenytoin、卡马西平 Carbamazepine、苯巴比妥 Phenobarbital）。此类药物强力诱导肝脏微粒体 CYP3A4 酶系，会急剧加速分子靶向药（如 EGFR 抑制剂奥希替尼、ALK 抑制剂阿来替尼）及化疗药物的体内清除，导致靶向血药浓度断崖式下跌引发肿瘤暴发进展；优先选用无酶诱导作用的抗癫痫药（左乙拉西坦、拉考沙胺、丙戊酸等），且任何用药方案调整均须由专科医师决定。'
      ],
      sources: [
        {
          org: 'International League Against Epilepsy (ILAE)',
          doc: 'A definition and classification of status epilepticus: Report of the ILAE Task Force',
          version: '公开指南条目',
          original: false,
          secondaryUrl: 'https://www.nccn.org/guidelines/category_1',
          note: 'ILAE 惊厥性癫痫持续状态 T1 与 T2 阈值权威规范'
        },
        {
          org: 'NCCN Clinical Practice Guidelines in Oncology',
          doc: 'Central Nervous System Cancers (Brain Tumors / Seizure Prophylaxis)',
          version: '公开指南条目',
          original: false,
          secondaryUrl: 'https://www.nccn.org/guidelines/category_1',
          note: 'NCCN 脑肿瘤抗癫痫药选择与避免酶诱导相互作用规范'
        }
      ]
    },
    {
      id: 'evidence',
      title: '2. 医学资料规范和指南情况',
      intro: '本工作台严格对照 ILAE、AES、NCCN 与中华医学会神经病学分会指南整理客观记录字段，仅原话照录神经影像报告、脑电图 EEG 报告、发作持续时间（min）与主诊医生抗癫痫药医嘱，所有药物启停、剂量调整及二线急救方案均归专科医生。',
      table: {
        head: ['机构', '文件', '版本 / 年份', '原件状态', '本台的用途'],
        rows: [
          ['NCCN', 'Central Nervous System Cancers Guidelines (Brain Tumors / Seizures)', '公开条目', { url: 'https://www.nccn.org/guidelines/category_1', kind: 'hub', text: '官方入口（需自行注册）↗', note: 'NCCN 官网中枢神经系统肿瘤指南目录（需注册）' }, '对齐脑胶质瘤/脑转移伴惊厥非酶诱导 ASM（左乙拉西坦/拉考沙胺）推荐与 CYP3A4 规避原则'],
          ['ILAE / AES', 'ILAE 癫痫持续状态定义、分期与院前/急诊阶梯急救指南', '国际共识', { nolink: true, text: '公开文献口径已核', note: '对齐 T1=5min 急救、T2=30min 阈值、院前侧卧位通气与静脉二线负荷时间窗' }, '明确发作持续时长（min）、每周发作频次与急救时间轴分级散点'],
          ['NCI CTCAE', 'Common Terminology Criteria for Adverse Events (CTCAE)', 'v5.0', { url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf', kind: 'pdf', text: '官方 PDF 原件 ↗' }, '惊厥急症分级、血小板减少（PLT）、转氨酶升高（ALT）与电解质危急值对照'],
          ['ClinicalTrials.gov', '癫痫持续状态与脑肿瘤相关惊厥临床研究离线快照（22 项）', '2026-11-28', { url: 'https://clinicaltrials.gov/search?cond=Status+Epilepticus', kind: 'hub', text: '官方检索入口 ↗', note: '官方检索入口，本台保存 22 条离线快照供粗筛对账' }, '展示研究三要素与粗筛符合度（登记状态未核实）']
        ]
      },
      sources: [
        {
          org: 'NCCN',
          doc: 'Central Nervous System Cancers Guidelines',
          version: '官方入口',
          entry: true,
          url: 'https://www.nccn.org/guidelines/category_1',
          note: 'NCCN 官网指南目录（需注册）'
        },
        {
          org: 'NCI CTCAE',
          doc: 'CTCAE v5.0 Quick Reference',
          version: 'v5.0',
          original: true,
          kind: 'pdf',
          url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf',
          note: '公开 PDF 原件'
        }
      ]
    },
    {
      id: 'landscape',
      title: '3. 院前急救时间轴与抗癫痫药管理版图',
      ordering: {
        mode: 'source-order',
        sourceUrl: 'https://www.nccn.org/guidelines/category_1',
        rationale: '严格按照 ILAE / AES / NCCN 公开指南结构，依次呈现院前急救时间轴分工、非酶诱导型 ASM 治疗窗与谷浓度监测、电解质危急值筛查及多药联用安全性，不作个体排序推荐。'
      },
      intro: '肿瘤相关惊厥的管理核心是「院前 5 分钟黄金安全急救」与「长期平稳抗癫痫用药且不干扰抗癌治疗」。',
      points: [
        '院前急救分秒必争时间轴：0–1 分钟立即就地平卧头偏向一侧（侧卧位），解松颈部衣扣清理呕吐误吸；1–3 分钟看表掐秒计时并手机录像（录下抽搐部位与眼球偏向供医生鉴别）；3–5 分钟若抽搐持续未停准备呼叫 120，准备病历医保卡与正在服用的靶向/抗癫痫药清单；≥5 分钟触碰 T1 阈值即刻转入急诊绿色通道，由医护执行一线静脉安定/咪达唑仑及二线抗癫痫药负荷。',
        '抗癫痫药（ASM）稳态谷浓度监测：左乙拉西坦治疗窗 12.0–46.0 μg/mL，丙戊酸治疗窗 50.0–100.0 μg/mL；服药时间必须规律（bid 间隔 12 小时），严禁漏服或擅自增减药；定期在清晨服药前空腹抽血检验血药谷浓度。',
        '急症电解质与生化危急值监测：低钠血症（Na+ <135 mmol/L，严重者 <120 mmol/L）、低钙（Ca2+ <2.15 mmol/L）、低镁（Mg2+ <0.75 mmol/L）是肿瘤患者惊厥高发的常见可逆诱因；长期服用抗癫痫药需定期复查肝功能（ALT）与血小板（PLT），防止肝损与骨髓抑制。',
        '以上仅为公开指南中的常见抗癫痫与急救监测框架，不代表任何一项适合你；具体方案、减量与停药需要问你的医生。'
      ],
      sources: [
        {
          org: 'NCCN / ILAE',
          doc: 'Clinical Practice in Brain Tumor Related Seizures',
          version: '2024–2026',
          original: false,
          url: 'https://www.nccn.org/guidelines/category_1',
          secondaryUrl: 'https://www.nccn.org/guidelines/category_1',
          note: '肿瘤惊厥急救时间轴、ASM 血药浓度与代谢防线指南'
        }
      ]
    },
    {
      id: 'trend',
      title: '4. 前沿研究与发作日志长期管理',
      intro: '国际前沿正在推进速效鼻喷剂院前阻断（咪达唑仑鼻喷雾剂、地西泮鼻喷剂）、新型第二代/第三代抗癫痫药（拉考沙胺、布瓦西坦）、新型神经甾体（SAGE-547、加奈索龙）以及便携式长程脑电监测在肿瘤相关惊厥管理中的应用。',
      points: [
        '速效院前鼻喷阻断剂：家属可在医生开具处方并培训后备有咪达唑仑鼻喷雾剂，在发作早期（单次持续 3 分钟以上或丛集连发时）经鼻腔快速给药，显著降低进展为难治性癫痫持续状态的风险。',
        '长程视频脑电图（cEEG）监测：针对脑转移瘤或放化疗后反应迟钝、意识模糊患者，cEEG 能及时捕获无明显抽搐的非惊厥性癫痫持续状态（NCSE），指导精准调整用药。',
        '发作日志与急诊交接摘要：家属坚持记录每次发作日期、持续时间（min）、抽搐表现、是否有诱因（漏药/发热/低钠），在急诊交接时一键出示一图秀与交接卡，让急诊医生 10 秒内掌握病史。'
      ],
      sources: [
        {
          org: 'ClinicalTrials.gov',
          doc: 'Status Epilepticus and Tumor-Related Seizures Snapshot',
          version: '2026-11-28 快照',
          original: false,
          url: 'https://clinicaltrials.gov/search?cond=Status+Epilepticus',
          secondaryUrl: 'https://clinicaltrials.gov/search?cond=Status+Epilepticus',
          note: '登记状态一律未核实，请以官方登记页与主诊医生核实为准'
        }
      ]
    }
  ]
}
