# dsh-boot-nexus v0.9.2（候选发布说明）

**状态：准备中，尚未发布。** 最终 commit 和资产 bytes/SHA-256 写包外 receipt/Release 校验附件，不写入包内造成自指。

## 本轮变更

- 声明最低宿主 DSH >=0.2.2-rc.1。实际 rc.5 检查器及已安装 dshmarket 1.86.1 函数确认 rc.0 不兼容，rc.1–rc.5 与 0.2.2 准入；准入不代表各版本完整运行验收。
- daily 按本地日期重置；Suite 保留人工确认/允许跳过；每次 Host apply 使用新会话、令牌与 nonce。
- Suite 加载失败/超时走 fail-open，不再写 session/day 成功标记，可同周期重试；RED 4/4 failed→GREEN 4/4，联合运行时 27/27 通过，最终全套已通过。
- 触发文案对齐实际进入主界面行为；静默提示控件保留配置但禁用并说明原因。
- 补入精确上游 Suite MIT 原文及 NativeDog1 BSD 全文，保留原媒体 NOTICE。whale 上游原文明示覆盖 media/*.mp4；指定 2K 变换/原始来源、bigfish 的具体分发范围仍待证，媒体总门禁未闭。
- Release workflow 增加 tag/package/已存在 Release 对齐及同名资产停写，取消覆盖上传。

## 验证现状

- 起始 504 项：481 pass / 15 fail / 8 skip，原始失败记录保留。
- 接入修复后一轮 526 项：525 pass / 0 fail / 1 Windows symlink 权限 skip，39.9978785s；第四修复后 fresh 全套 530 项：529 pass / 0 fail / 1 symlink 权限 skip，39320.0846ms。
- 兼容 8/8、真实 rc.5 接口/reapply 9/9、React/Edge UI 4/4，分别只覆盖声明层。
- workflow tag 15/15、真实 shell step mock-gh 8/8；候选源码/生成物 Standards 与 Spec 独立终审通过，正式发行仍受下述门禁约束。
- UI 同条件夹具有测量，基线波动明显，不声称因果提速。正式音画、持久化、重启、OS DPI 与 CPU/GPU 等 not-run。
- 当前唯一 confirmed 为 P0=0/P1=0/P2=8/P3=1：产品 P2 6、工程 P2 2、工程 P3 1。新增登记 N092-P2-08 是 r2 包内 BSD 全文缺项，源码已补；该项基线已有/本轮引入待定。
- r2 实装 CLI add/remove、服务 5/5、包内回归 7/7 与 462/462 映射通过，保留为 r2 时点。文本增量后开发者复核 92/92 代码/脚本/测试/manifest/目标素材相关文件未改；本次未重跑完整测试，不把 r2 实装当成 r3 验收。

## 安装与发行状态

目标包 dsh-boot-nexus-0.9.2.tgz。r2 已实装但未含本次 BSD 全文，历史包和记录保留；当前 r3 prepack pending。文档冻结后统一重包，核验全文逐字/6 标记及引用，再做隔离安装、资源与 hash 对账。配置、媒体和浏览器本机数据需保留并验证恢复。

GitHub 0.9.2 未发；市场原条目 v0.6.2，原 PR #21374 目标 v0.9.1，本轮只备原地升级资料。repo URL、收藏键、评论 term 保留。网站/dshmarket 与宿主 format-1 索引分层验收，不承诺 GitHub-only 自动进入后者。

详见[工程报告](<RELEASE-REPORT.md>)、[问题账本](<AUDIT-LEDGER.md>)及[门禁](<RELEASE-CHECKLIST.md>)。
