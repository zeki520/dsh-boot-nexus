# Nexus Studio 0.9.0-rc.1 工程候选交付报告

更新：2026-12-06（Asia/Shanghai）。交付类型：本地工程候选，整体产品升级尚未通过正式原生验收。正式磁盘安装保持 0.8.2；本轮未安装候选、未替换正式 profile、未 push／tag／发布远端 release。

## 1. 结论与准入

- 冻结代码已执行完整 `npm test`：454 tests，453 pass，0 fail，1 skip，0 cancelled，34690.669 ms，exit 0。
- 13 项既有状态／数据／预览／媒体／种子／音频／裁剪 finding 获独立限定 candidate closure；不等于所有质量项、所有需求或原生表现签收。
- 音乐两个原反例获限定复测通过；跨标签页非 CAS 的实际数据保留残余仍为 **Q-MUSIC-CAS-RESIDUAL-01 / P2 / confirmed / open**。
- 正式安装准入未满足：原生音画、真实 GPU／DPI／休眠、三臂性能、完整用户态备份与双轨回滚仍待验。因此保持 rc，不签正式 0.9.0。
- 本地 tarball 的最终实体 SHA、npm integrity、文件数与 Git 提交身份统一记录于[包外校验回执](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.9.0-rc.1-receipt.json>)；包内不嵌入自身哈希，避免自引用。

## 2. 已实现的结构与功能

1. 单一运行 owner、会话状态机、latest-epoch 预览；abort／终态／旧回调不抢新 owner。session／daily 跳过开机片头后仍保留已保存的屏保服务。
2. Animation、Suite、550C／UEG 保留；86 份原始 550C 文件以 provenance 构建门禁与完整归档保护，原 Suite runtime 保留，派生音量接缝集中维护。
3. 八区 Studio 复用原全宽插件卡；共享 draft／saved 状态、撤销、重载、校验定位、导入导出与草稿预览。音乐资源的即时操作独立标注。
4. 共享字段注册表提供默认值／范围／单位；兼容未知字段、旧 Suite／550C 数据和素材禁用引用。坏配置、读失败、备份失败、未决发布代阻断写入，不静默重置。
5. 受控 raw 媒体导入、稳定身份、显式重扫、搜索筛选排序、列表／网格、批量草稿启用；可见缩略图最多双并发、离区取消，原件保留。
6. 六个 0–1 音频倍率与静音；按原音源一次乘算，保留 fade／crossfade／duck／loop。Suite 无 WebAudio／建图异常时的实际 sink 与首帧淡入已覆盖。
7. 本地照片、QR 和音乐读取的取消、期限与晚回调隔离；原曲库 ID／格式及 3774464 raw-byte 总限额保留。
8. 自有壁纸、屏保指针、提示与受限退出 canvas；截图按原屏幕 cover 构图取样，捕获仍 attached 后立即释放媒体。自有层不改宿主全局表面。

详细设计见 [架构审查](<ARCHITECTURE_REVIEW.md>)、[UI 设计系统](<UI_DESIGN_SYSTEM.md>)、[配置兼容](<CONFIG_COMPATIBILITY.md>)。未将有限截图或 API 几何等同于真实像素、听感或 GPU 性能。

## 3. 新鲜统一验证

命令（产品根目录）：

~~~bash
npm test
~~~

[最终原始回归日志](<REGRESSION-0.9.0-rc.1-final.log>)：43461 bytes／481 行，SHA-256 `802a514a6b20695f73bb3f826b13813822ac1cb5ed9f0268240a72f44fcd4aca`。运行 job 已收集，exit 0。仅跳过 file symlinks are rejected，原因 Windows file symlink privilege not available；相邻路径／链接保护有其他测试，但该文件 symlink 实例仍标 skip。

构建输出：[550C 派生引擎](<../lib/550c-engine.js>) 307966 B／13 parts／verifiedFiles 86，SHA-256 `96ed371de749a566ca6bb47c43b4dbb879d16f2a0d08aa98a37b11471658a266`；[运行时 IIFE](<../lib/runtime.js>) 87401 B，SHA-256 `d16185c888a43c020d2d63e79343798bd839d578f2170963f084152c9f0102a5`，与 [构建元数据](<../lib/runtime.meta.json>) 一致。

runtime 超过 65536 B 软预算、低于 98304 B 硬预算，保留 WARN；未抬高预算、未删除原画素材来换取通过。相较 0.8.2 历史 64778 B 是体积增长，不称性能优化已验。CPU／GPU／RAM 同机三臂样本均 n=0，方法见 [性能报告](<PERFORMANCE_BENCHMARK.md>)。

[首次 RED 日志](<REGRESSION-0.9.0-rc.1-initial.log>)与[中间 433 项 GREEN 日志](<REGRESSION-0.9.0-rc.1.log>)均保留，分别代表当时状态；三份指定回归日志纳入 Git，而非仅保存在忽略列表。完整命令／SHA／层级见 [测试矩阵](<TEST_MATRIX.md>)，44 个 REQ 的覆盖不等于 44 个 REQ 全部验收。

## 4. 独立审查与已知未闭项

既有 13 项逐根因闭环由原 reviewer 以 source runtime、实际临时 Host／文件系统及 VM 五批 fresh 复测：21／21、30／30、22／22、10／10、23／23，各 exit 0，0 skip。各批分列，不累加成整包通过率；完整逐项范围及 SHA 见 [审计台账](<SECURITY_REVIEW.md>)。

音乐独立复核：冻结 [设置适配器](<../src/client/550c-adapter.js>) SHA-256 `9c02f4c2d59dd68bee3aae2747dcfcc0da78b7f872094542df5cac1c09b2c5bf`；[专属回归](<../test/550c-music-cancel.test.mjs>) SHA-256 `dccfef7adc37a719496bd678b101a028de65df22943d056d0c2ccbaa799c6fde`。原触发作者 fresh music＋settings 53／53，238.34 ms，exit 0；原函数纯内存 33 场景中 30 项复核原触发与兼容、另 3 项实证非 CAS 限制，不将后 3 项计作修复成功。

**开放 P2 的具体机制**：最后比较之后、写 index 之前的外部提交，仍可被本次写覆盖；下一次检查虽中止，补偿也可能移除外部 index。ownership getter 取值后到恢复之间的外部 current 更新、以及同字节 ABA，也可能被补偿误认。仅对“已经观察到冲突”的赢家做保留不是全局原子 CAS。该余项有实际独立反例，单测全绿及源码注释都不等于余项关闭。

8 秒是贯穿读取／解码／提交检查点的逻辑 deadline：同步 base64／localStorage 运行不可抢占，返回后识别越时并补偿，最终 settle 可能超过墙钟 8 秒。文件发布的 capture／no-clobber 保护也不承诺 old writable fd、任意非合作 writer、kill／断电耐久。未决代保留并阻用，不自动挑选一代恢复。

## 5. UI 证据与原生缺口

- [历史 0.8.0 卡片](<screenshots/unified-card-080.png>)与[历史 0.8.2 曲库](<screenshots/music-tracks-082.png>)仅作为旧版记录。
- [Studio 窄布局](<screenshots/nexus-studio-task3-narrow.png>)与[280 px 媒体区](<screenshots/nexus-studio-task3-assets.png>)来自独立真实 React／Edge 合成夹具，不是正式 60416 GUI 的升级前后实拍，不证明 Windows 原生缩放。
- [正式原生验收 N01–N21](<REAL_ENV_ACCEPTANCE.md>)均保留 not-run；实际冷启、三引擎音画、真实 4K／AV1 解码、声卡、最小化／休眠／唤醒与完整 disable／restart／re-enable 仍待执行。
- 已有 WCU_POLICY_DENIED: this address belongs to the DSH host 记录保持，不改通道规避，不用另一服务冒充原 GUI。

## 6. 备份、安装与回滚

[基线审计](<BASELINE_AUDIT.md>)与[回滚 runbook](<ROLLBACK.md>)保留原身份。0.8.2 原包、Nexus 文件配置、原 Suite 配置与自定义模板完整目录已有所列副本；真实 browser 的本插件前缀键与完整 profile 恢复尚未验证。

14 份本地 TGZ 源均有原始指纹，其中 6／14 副本已核验、282679486 B；8 份 13529621 B 因 METADATA_UNSUPPORTED／os error 1307 未落盘。两个 link 安装映射、完整依赖快照、离线重放、隔离完整 Desktop 升级→回退及正式用户态升级→回退继续待验。未把 package manifest／lock 备份称为完整回滚通过；未覆盖正式 Cordis 层或其他插件。

正式安装保持原样。后续仅在备份、完整隔离原生核心用例与双轨回滚门禁满足后，才按正常宿主路径切换；本报告不触发安装／重启／删除／上传。

## 7. 本地包与 Git 交付身份

[本地候选 tarball](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.9.0-rc.1.tgz>)与[包外校验回执](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.9.0-rc.1-receipt.json>)为最终实体入口。receipt 不写回本包，避免哈希自引用。Git 提交在当前分支保留，不 merge／push／tag；旧 HEAD 的 0.6.2 与进入本任务时完整 0.8.2 脏树不是同一基线，升级差异另与基线快照比较。

收尾仍开放的用户目标：正式原生验收、性能三臂、完整备份与双轨回滚，以及上述音乐跨标签页数据保留余项。工程候选打包／提交不代表整个产品升级已完成。
