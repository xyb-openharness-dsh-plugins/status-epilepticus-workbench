/* 癫痫持续状态 / 肿瘤相关惊厥急症（Status Epilepticus · 小定惊宝 SeizurePal · CX-014F）规范化数据模型（schema.sql / 0001_initial）
 *
 * 家族四条契约：
 *   1. 看法恒不为结论（viewpoints 只是患者家属/照护者视角记录，无 is_conclusion 列）；
 *   2. 显式 null ≠ 0：未知日期、缺失测量值一律 NULL，不用空串或 0 冒充；
 *   3. 更正只新增版本，不覆盖（事实表带 ver 与 superseded_by，历史行保留）；
 *   4. 事实四层不合并（原始文件 / 导入候选 / 核对事实 / 指标观测分表存放）。
 *
 * 癫痫持续状态与惊厥急症数据层红线（0 判读列）：
 *   A. 全库不设任何判读类、推算类、分期类或入选资格类列名；
 *   B. 脑肿瘤脑转移原发灶原话照录、脑电图 EEG 与影像描述原话照录，工作台绝不推算或合并总分；
 *   C. 4 大分组 8 项核心指标（最长单次发作持续时长、每周发作频次、ASM血药谷浓度、血钠、血钙、血镁、ALT、血小板PLT）仅存客观测量值与自带参考区间；
 *   D. 临床试验匹配仅存核对项数（matched_count / checked_count / unknown_count），pct 读时计算；
 *   E. 私密记录三出口隔离：所有含隐私敏感风险的表均设 is_private（feelings_logs 缺省为 1），
 *      读模型看板摘要 / 复诊导出 / AI 上下文三出口共用同一 filterPublicRecords() 强制排除 is_private=1。
 */

PRAGMA foreign_keys = ON;

/* ---------- 一、档案与页面目录（4） ---------- */

CREATE TABLE IF NOT EXISTS subjects (
  profile_key   TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  age_years     INTEGER,
  meta          TEXT,            -- 侧栏第二行（如 56岁男 · 右额叶胶质瘤术后伴惊厥 · 左乙拉西坦+丙戊酸 · 家属代记）
  headline      TEXT,            -- 看板顶部家属代记客观事实摘要
  anchor_date   TEXT,            -- 首次惊厥或手术病理确诊锚点（YYYY-MM-DD，无则 NULL）
  anchor_label  TEXT,            -- 如「脑胶质瘤术后首次惊厥发作与规律抗癫痫药物随访起点」
  action_plan   TEXT,            -- 医生行动计划【原话照录】，界面不生成；无则 NULL
  dash_keys     TEXT,            -- JSON 数组：看板快捷卡键序
  created_on    TEXT,
  is_demo       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS section_titles (
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key),
  key         TEXT NOT NULL,
  title       TEXT NOT NULL,
  ord         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, key)
);

CREATE TABLE IF NOT EXISTS metric_defs (
  key           TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,   -- 4大随访分组 key
  unit          TEXT NOT NULL,
  decimals      INTEGER NOT NULL DEFAULT 1,
  chart_mode    TEXT NOT NULL DEFAULT 'curve', -- curve（连续曲线） / dots（离散散点，不连折线）
  change_mode   TEXT NOT NULL DEFAULT 'pct',   -- pct / abs
  color         TEXT NOT NULL,
  ctcae_term    TEXT,            -- 关联 NHC / ILAE / CTCAE 监测条目，无则 NULL
  note          TEXT,
  ord           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS metric_group_titles (
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key),
  category    TEXT NOT NULL,
  title       TEXT NOT NULL,
  ord         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, category)
);

/* ---------- 二、指标观测与病种专用业务日志（12） ---------- */

CREATE TABLE IF NOT EXISTS metric_observations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  metric_key    TEXT NOT NULL REFERENCES metric_defs(key),
  measured_on   TEXT NOT NULL,
  value         REAL NOT NULL,
  note          TEXT,
  source_kind   TEXT NOT NULL DEFAULT 'manual',
  is_private    INTEGER NOT NULL DEFAULT 0,
  ord           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS seizure_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  occurred_at             TEXT NOT NULL,
  duration_min            REAL NOT NULL,
  seizure_semiology       TEXT,
  trigger_factor          TEXT,
  is_cluster              INTEGER NOT NULL DEFAULT 0,
  cluster_interval_min    INTEGER,
  consciousness_recovered INTEGER NOT NULL DEFAULT 1,
  emergency_notified      INTEGER NOT NULL DEFAULT 0,
  video_recorded          INTEGER NOT NULL DEFAULT 0,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS asm_med_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  drug_name               TEXT NOT NULL,
  dosage_mg               REAL NOT NULL,
  route                   TEXT NOT NULL DEFAULT 'oral',
  freq_text               TEXT NOT NULL,
  started_on              TEXT NOT NULL,
  ended_on                TEXT,
  is_enzyme_inducing      INTEGER NOT NULL DEFAULT 0,
  compliance_status       TEXT NOT NULL DEFAULT 'regular',
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS asm_blood_concentration_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  drug_name               TEXT NOT NULL,
  sampled_at              TEXT NOT NULL,
  trough_value            REAL NOT NULL,
  unit                    TEXT NOT NULL DEFAULT 'μg/mL',
  reference_window        TEXT,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS emergency_red_flag_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  triggered_at            TEXT NOT NULL,
  t1_exceeded             INTEGER NOT NULL DEFAULT 0,
  continuous_unconscious  INTEGER NOT NULL DEFAULT 0,
  call_120_at             TEXT,
  hospital_arrived_at     TEXT,
  rescue_drug_given       TEXT,
  outcome_note            TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS emergency_rescue_timeline_logs (
  id                          INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key                 TEXT NOT NULL REFERENCES subjects(profile_key),
  step_minute_range           TEXT NOT NULL,
  action_taken                TEXT NOT NULL,
  position_cleared            INTEGER NOT NULL DEFAULT 1,
  timer_video_kept            INTEGER NOT NULL DEFAULT 1,
  foreign_object_avoided      INTEGER NOT NULL DEFAULT 1,
  physical_restraint_avoided  INTEGER NOT NULL DEFAULT 1,
  rescue_agent_text           TEXT,
  is_private                  INTEGER NOT NULL DEFAULT 0,
  ord                         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS electrolyte_crisis_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  sampled_on              TEXT NOT NULL,
  sodium_val              REAL,
  calcium_val             REAL,
  magnesium_val           REAL,
  potassium_val           REAL,
  correction_action       TEXT,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS liver_bone_marrow_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  sampled_on              TEXT NOT NULL,
  alt_val                 REAL,
  ast_val                 REAL,
  plt_val                 REAL,
  wbc_val                 REAL,
  hb_val                  REAL,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS eeg_neuro_imaging_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  exam_date               TEXT NOT NULL,
  exam_type               TEXT NOT NULL,
  finding_summary         TEXT,
  epileptiform_discharge  TEXT,
  lesion_location         TEXT,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS oncology_primary_tumor_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  primary_cancer_type     TEXT NOT NULL,
  intracranial_lesion_type TEXT,
  systemic_treatment      TEXT,
  targeted_agent_name     TEXT,
  ddi_screen_status       TEXT NOT NULL DEFAULT 'screened_safe',
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS dd_interactions_logs (
  id                          INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key                 TEXT NOT NULL REFERENCES subjects(profile_key),
  checked_at                  TEXT NOT NULL,
  asm_agent                   TEXT NOT NULL,
  oncology_agent              TEXT NOT NULL,
  interaction_mechanism       TEXT,
  cyp3a4_involvement          INTEGER NOT NULL DEFAULT 0,
  avoidance_recommendation    TEXT,
  note                        TEXT,
  is_private                  INTEGER NOT NULL DEFAULT 0,
  ord                         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS hospital_records (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  hospital_name           TEXT NOT NULL,
  department_name         TEXT,
  contact_phone           TEXT,
  room_address            TEXT,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ord                     INTEGER NOT NULL DEFAULT 0
);

/* ---------- 三、文件、抽取流水线与全局配置（4） ---------- */

CREATE TABLE IF NOT EXISTS files (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  file_name     TEXT NOT NULL,
  file_size     INTEGER NOT NULL,
  file_hash     TEXT NOT NULL,
  mime_type     TEXT,
  uploaded_at   TEXT NOT NULL DEFAULT (datetime('now')),
  storage_path  TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS observation_candidates (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  file_id           INTEGER REFERENCES files(id),
  batch_id          TEXT NOT NULL,
  metric_key        TEXT NOT NULL,
  candidate_value   REAL NOT NULL,
  candidate_unit    TEXT,
  confidence_score  REAL,
  in_use            INTEGER NOT NULL DEFAULT 0,
  review_note       TEXT
);

CREATE TABLE IF NOT EXISTS import_batches (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key     TEXT NOT NULL REFERENCES subjects(profile_key),
  source_file     TEXT NOT NULL,
  parsed_count    INTEGER NOT NULL DEFAULT 0,
  accepted_count  INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  status          TEXT NOT NULL DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS app_setting (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

/* ---------- 四、家属问答、私密感受、随访沟通与试验收藏（5） ---------- */

CREATE TABLE IF NOT EXISTS feelings_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_at     TEXT NOT NULL,
  mood_emoji    TEXT,
  notes         TEXT NOT NULL,
  is_private    INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS visit_prep_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  question_text TEXT NOT NULL,
  answered_text TEXT,
  category      TEXT NOT NULL DEFAULT 'emergency_plan',
  is_private    INTEGER NOT NULL DEFAULT 0,
  ord           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trial_matches (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key         TEXT NOT NULL REFERENCES subjects(profile_key),
  nct_id              TEXT NOT NULL,
  matched_count       INTEGER NOT NULL DEFAULT 0,
  checked_count       INTEGER NOT NULL DEFAULT 0,
  unknown_count       INTEGER NOT NULL DEFAULT 0,
  matched_items_json  TEXT,
  notes               TEXT,
  is_private          INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS trial_saved (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key),
  nct_id      TEXT NOT NULL,
  saved_at    TEXT NOT NULL DEFAULT (datetime('now')),
  user_note   TEXT,
  is_private  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  action        TEXT NOT NULL,
  target_type   TEXT NOT NULL,
  target_id     TEXT,
  details       TEXT,
  performed_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
