# Nexus Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development or executing-plans to implement this plan task-by-task. Follow the catalog and OPS file APIs.

**Goal:** 在保留 0.8.2 数据和三引擎特色的前提下，交付具备可靠生命周期、无保存预览与导航式媒体配置中心的 Nexus Studio 候选，并以真实验收决定发布状态。

**Architecture:** 复用原宿主入口和上游引擎。ConfigRepository、PlaybackSession、StudioDraft 与 AssetRepository 分别隐藏持久化、资源所有权、编辑事务和媒体边界。接口以 ARCHITECTURE_REVIEW.md 的 v1 合同为准。

**Tech Stack:** ESM JavaScript、Node >=22.19.0、真实 DSH 0.2.2-rc.1、宿主 React、Node test、React/Edge 浏览器夹具；不引入云服务或宿主改动。

**Spec:** 用户完整升级要求与本地 docs/BASELINE_AUDIT.md、docs/UI_DESIGN_SYSTEM.md、docs/ARCHITECTURE_REVIEW.md。

## Global Constraints

- 只修改本插件工作树；不改 DSH core、其他插件或 pristine 550C 86 原文件；不 push。
- 用户已授权自主实施、备份后候选安装和交付 Git 提交，无需提问。正式切换仍服从其核心门禁。
- 文件 list/search/read/write/edit/copy 只走 OPS；Git、构建、测试、进程管理走执行工具。已知 CodeGraph CLI 缺失不再重试；既有 WCU 拦截不换通道绕过。
- 保留 0.8.2、legacy、未知字段、模板、媒体启用状态、原生照片/QR/曲库键与 ID。不得重置数据来修故障。
- 源码/自动测试/实际安装/加载运行态/正式桌面音画五层证据独立；未跑与跳过不折算通过。

## Review Focus

- 保存期间继续编辑和跨窗口摘要冲突，草稿与原数据都应保留。
- 屏保空池、全禁用、解码失败，主界面必须无锁无遮罩。
- 多个乱序 preview、卸载与异常，旧媒体和异步回调不能复活。
- browser storage 拒写/配额满与 corrupt 备份失败，旧字节不能被默认值覆盖。
- 窄容器/200%/高亮壁纸/键盘导航，草稿、焦点与工具栏不能丢失。

## Task 0: 基线封存与审计

- [x] 保存 dirty Git 快照、安装包、配置与媒体/marker；记录浏览器备份缺口。
- [x] 运行 npm test: 171/170/0/1；真实 React/Edge 基线 22 项。
- [x] 综合四专家结论，形成上述三个设计文件。
- [ ] 补齐 profile 覆盖路径/自定义模板清单及隔离安装依赖快照；真实桌面基线维持 not-run。

## Task 1: ConfigRepository 与兼容

**Owner/Files:** 主会话；src/shared/config-schema.js、src/host/config.js、src/index.js、src/host/routes.js、test/config.test.mjs 和新 config/preview 路由测试。

**Interfaces:** Produces schema/defaults/capabilities、POST /preview 的内存 plan、expectedDigest 冲突检测。精确签名见架构合同 v1。

- [ ] 先写并运行 corrupt copy EIO / 非 ENOENT read / unknown round-trip / CAS conflict / preview zero-write 失败测试。
- [ ] 实施单一默认值/schema、保护式恢复、幂等迁移、保存与临时 plan；坏输入返回明确校验，不默默覆盖。
- [ ] 运行 node --test test/config.test.mjs 及新路由测试；记录 red/green、退出码、差异与兼容 fixture。

## Task 2: PlaybackSession 与三引擎

**Owner/Files:** 高级开发者；src/runtime/*.js、src/host/550c-routes.js、src/client/550c-adapter.js、scripts/build-550c.mjs 及对应测试。主会话统一 build，避免生成文件写者竞争。

**Interfaces:** Consumes POST /preview 返回 plan。Produces Promise preview + window.__DBN_PREVIEW__、唯一 owner、临时 engineSettings storage、settings.defaults()/validate()。

- [ ] 将 Q-STATE-01/02/03、Q-PREVIEW-01 写成生产 normalize 接受范围内的失败回归；含空池/全禁用/error、session/daily、旧异步结果、dispose。
- [ ] 修复集中清理、频率/常驻分离、epoch+abort、preview 不写 session/day/storage；隐藏/恢复/pagehide 的有界处置。
- [ ] 保留原 Animation/Suite/550C 驱动与幕次；以能力 prepare/play/skip/abort/dispose/error 合同封装，不重写视觉。
- [ ] 测试 550C 原生与 UEG 嵌套读取临时 storage，退出销毁所有媒体/监听器/计时器/DOM。

## Task 3: StudioDraft 与八区 UI

**Owner/Files:** UI 设计师；src/client/index.js、新 src/client/studio-model.js（如确有减耦价值）与 test/unified-card.test.mjs/新 UI 测试。

**Interfaces:** Consumes config payload 增量 schema/defaults/capabilities 和 preview v1；只传 engineSettings 给 browser runtime。

- [ ] 先写 dirty-after-save、保存中编辑、导航保草稿、撤销/模块重置、无保存预览、键盘与音频停止测试并观察失败。
- [ ] 按设计文件实施八区、真实 overview、44 px 控件、稳定字段 ID、透明壁纸下不透明局部表面、持久 toolbar。
- [ ] 保留所有旧字段接线，普通字段、550C 暂存和曲库即时语义清楚；增加搜索、校验摘要、导入导出与模块/全局重置。
- [ ] 本地身份预览/照片与 QR 使用真实编解码；曲目删除卡内确认；不把 ID 暴露为可读名称。
- [ ] 真实浏览器核验导航/数据/键盘/容器响应；不得只断言按钮或源字符串存在。

## Task 4: 素材、音频与常驻视觉服务

**Owner/Files:** 主会话与下一轮显式分配；src/host/media.js、受限新 routes、src/runtime/30-media.js、40-stage.js 需与 Task 2 串行交接。

- [ ] 先补安全导入/符链/配额/重复/缺失/坏 codec、素材启用池和 lazy probe 测试。
- [ ] 实施有限探测/缩略图队列、元数据、搜索筛选排序网格/列表与批量启用；导入只进受控目录、不删除原件。
- [ ] 审计所有音频来源、音量/淡化/loop/duck/crossfade，统一停止；保留原 3774464 字节曲库限额并解释。
- [ ] 接线 wallpaper/pointerEffect 与可观测屏保，验证用户活动与失败恢复。optional avoid-repeat 需保留 random 原语义。

## Task 5: 独立复审、故障与性能

**Owner:** 独立代码审查工程师；项目经理维护矩阵；主会话复测。

- [ ] 记录 config/FSM/mutex/random/media/audio/saver/draft/preview/host/disposal/fault 覆盖；每 finding 独立复测，不弱化断言。
- [ ] 同设备/媒体/配置比较备份 0.8.2 与候选，分开 designed duration 与 first-frame/setup/idle/dispose 开销。browser fixture 性能与真机 GPU/听感分开报告。
- [ ] npm test、npm run test:package、真实 Cordis/WebServer 隔离组合、React/Edge 全套；关闭全部 P0/P1。

## Task 6: 候选、回滚与交付

- [ ] 更新 docs/CONFIG_COMPATIBILITY.md、SECURITY_REVIEW.md、PERFORMANCE_BENCHMARK.md、TEST_MATRIX.md、REAL_ENV_ACCEPTANCE.md、ROLLBACK.md、FINAL_DELIVERY.md、README.md、CHANGELOG.md。
- [ ] 生成 0.9.0-rc.2 tarball/SHA；在全新和 0.8.2 数据克隆 profile 升级/回退，比较其他插件实际解析树与文件。
- [ ] 正式 DSH 三引擎完整播放、音频/身份QR/素材/屏保/保存重启/禁用重启/回滚必须有真实证据；环境缺口维持候选，不宣称产品级完成。
- [ ] 确认核心门禁再切正式 profile；核验最终候选、安装与加载 SHA；用户要求的 Git 提交由主会话统一完成，不 push。

## Rulings

- 已按用户点名沿用四位专家的现有会话，防止超时后重复首轮调查；独立复审与实现分离。用户不希望提问，明确实施授权优先于技能里的确认流程。
- SDD shell 建目录与用户 OPS 文件规则冲突，采用 docs/NEXUS_STUDIO_PROGRESS.md 记录持久 ledger；不调用 shell 文件绕行。
- 原始长请求在会话压缩后以完整需求摘录保存，PM 提议的 P0–P12 仅为门禁分组，不冒充用户原 Phase 编号。
