/**
 * 身份常量：插件 id、API 前缀、数据根目录名、UI 入口（癫痫持续状态 / 肿瘤相关惊厥急症 · 小定惊宝 SeizurePal · CX-014F）。
 * `PLUGIN_ID` 必须与 cordis.patch.yml 的 insert id 一致（status-epilepticus-main）。
 * `API_PREFIX` 必须为包名 slug（status-epilepticus-workbench）子串，保证路由同源不碰撞。
 */
export const PLUGIN_ID = 'status-epilepticus-main'
export const PACKAGE_NAME = '@xyb-community/status-epilepticus-workbench'
export const API_PREFIX = 'status-epilepticus'
export const HOME_DIR = 'status-epilepticus'
export const DB_FILE = 'status_epilepticus_workbench.sqlite'
export const UI_ENTRY = 'index.html'
export const DEV_PORT = 7880
