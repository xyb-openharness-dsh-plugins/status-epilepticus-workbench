# Schema 冻结契约（小定惊宝 SeizurePal · 癫痫持续状态 / 肿瘤相关惊厥急症 · CX-014F）

- 冻结迁移文件：`schema/0001_initial.sql`
- 全量镜像文件：`schema/schema.sql`
- SHA-256：`43e225332da30a04821c6d7c1e5f7e11fa6a03d5b550b140e1d1c3e32df0f1be`
- 冻结日期：`2026-11-28`

## 不可变契约

1. `0001_initial.sql` 冻结后禁止原地修改，后续变更只能新增 `0002_*.sql` 增量迁移。
2. `schema/schema.sql` 必须与 `schema/0001_initial.sql` 保持逐字节一致。
3. 全库 25 张表严禁出现任何判读类、推算类或入选资格类列名；脑胶质瘤/脑转移瘤原发灶、脑电图 EEG 与神经影像原话照录，发作持续时间（min）与发作频次仅记录客观数值，急救时间轴与抗癫痫药依从记录严格采用流程性客观词表。
4. 所有私密敏感表均带 `is_private` 字段（`feelings_logs` 缺省为 `1`），看板摘要 / 复诊导出 / AI 对话上下文三出口共享 `lib/privacy.mjs` 强制隔离。
