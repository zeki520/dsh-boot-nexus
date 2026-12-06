# SDD ledger — plan: docs/NEXUS_STUDIO_PLAN.md

## 2026-12-05 Phase 0

- Goal goal-8a0386c5-81bf-41c0-be63-4271cc152f1d active。
- 完成 Git dirty 快照 13b1646472cba5cc448c20d5d2330bc91ff1b6b4，backup ref refs/nexus/baseline-082-20261205-2133，402 条目；源分支未移动。
- OPS 已安装/配置/媒体快照完成；浏览器真实前缀键备份缺口保留。
- 新鲜 npm test exit 0，171/170/0/1，35407.3299 ms；真实 React/Edge 基线 22 项 exit 0。正式桌面 not-run。
- 四专家首轮已回传。已确认 Q-STATE-01/02/03、Q-PREVIEW-01、Q-DATA-01 等；安全分域仍在收尾。
- 主会话已写审计/架构/UI/实施计划。产品改动尚未开始。Task 1/2/3 将按文件所有权并行，生成物由主会话统一 build。
- Ruling: 保存原 550C storage 格式与容量，不迁移用户曲库；原因是其浏览器备份和真实配额尚未覆盖，避免扩大回滚风险。
- Ruling: 正式音画与 GUI 权限缺口不借其他通道规避；独立 fixture 证据只签对应层。

## 2026-12-05 23:27 协同恢复与 Task 4 媒体接入

- 用户确认继续协同；原四位专家会话延续，按既定文件边界执行，未创建重复成员。goal revision 2 active/armed。
- Task 1 配置仓储与独立草稿预览已实现，独立审查仍有三个待修复项：扩展组覆盖、提交边界外部改写、config:null 草稿验证。审查 fixture 的 18/22 通过不代表 Task 1 验收完成。
- Task 2 生命周期专家新增隐藏恢复、pagehide、晚响应、后台轮询覆盖，playback 两文件 21/21；550C 派生物由该专家本次构建，主会话未并行构建。
- Task 3 设计师负责八分区 Studio 与客户端测试，媒体 API 已交接；既有 17 项单测通过不替代最终浏览器与真实桌面验收。
- Task 4 新真实隔离 Cordis/WebServer/Connection 测试先 0/3，再接库存、raw 流式导入与显式重扫；固定旧 disabledClips 引用，配置 JSON 和 digest 均保持不变。
- Host GET config 只读当前库存，不再偷偷重扫；GET assets、POST assets/rescan、POST assets/import 均沿原信任闸门。媒体流使用已验证句柄，覆盖扫描后池目录换成 junction 的情况。
- 新故障测试先 8/12：停滞上传、发布后身份提交失败、2000 条历史身份上限、旧超大文件编号均实际失败。修复后相关五文件 33/33、0 skip、exit 0、887.3074 ms。
- 已设置单次 512 MiB、总库 4 GiB、单池 500 条上限；上传闲置 30 秒、总读取 5 分钟；历史身份与单条读取的 JSON 字节均有界。失败只回收本次新文件，原件保留。
- 新增哈希可信性测试为 13/14，持久化 sha256 被当作当前字节复现错误重复判定，修复进行中；种子预置路径和提交原子性继续检查。
- 正式 GUI 地址受既有 WCU_POLICY_DENIED 影响，未换通道。正式桌面、音画、重启、性能三组对照、安装/回滚 core gate 均待实际证据，版本状态仍是开发中。

## 2026-12-06 00:06 交接补录：媒体身份、发布竞争与未闭环门禁

- 证据口径：本条补录主会话00:06:49交接；PM本轮用OPS核对当前源码、断言、独审fixture与既有报告，未执行产品测试、构建或安装。下列执行数字属于主会话回传，原命令、完整输出、exit/skip明细与运行工件SHA仍待执行方绑定；静态文件SHA只证明所读文件。详见[矩阵第7节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)，旧历史段保留。
- Task4 Unicode：主会话回传真实回归19/19、独立Unicode closure 2/2。已核对[精确磁盘名称身份键](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/asset-repository.js#L13>)、[两项Unicode回归断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/asset-repository.test.mjs#L233>)及[独审原触发fixture](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs#L62>)；两个结果不相加为整包验收数，独审2/2只覆盖Unicode子项。
- Task4 发布竞争：主会话回传新测试3个顶层case先RED，随后媒体/seed/真实Host定向组合36/36；[发布测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/generation-publication.test.mjs#L17>)现有3个顶层注册加5个nested，共8个计数，已包含于该组合。源码和断言包含缺少hard-link能力、capture竞争、final-link竞争及link EIO恢复；[共用发布接口](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js#L16>)已由媒体registry和seed调用。独立CAS closure仍待reviewer裁定，未记录done；接口注释保留旧可写句柄与掉电持久性的保证边界。
- Task2：此前定向回归回传86 pass、1 skip，保留为原批次历史；本轮只核对[session故障用例](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs#L25>)与[preview故障用例](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-preview.test.mjs#L16>)的存在与范围。该数字不升级为当前工作树完整回归，skip具体原因以原输出为准。
- Task3：媒体UI定向回传28/28；[媒体交互断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/unified-card.test.mjs#L520>)覆盖按需库存、筛选排序、批量草稿、raw File导入及rescan。[可见性/双并发/退出取消实现](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/index.js#L955>)和[真实React/Edge断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-ui-browser.test.mjs#L70>)已存在，lazy/browser/photo/audio仍在进行；测试定义及已有窄屏截图不充当本轮浏览器或真机完成证据。
- Task1/音频：config提交边界与audio-plan部分RED由开发者继续处理；已核对[config提交故障断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config-commit.test.mjs#L44>)和[audio-plan断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/audio-plan.test.mjs#L10>)，保留待修复/待复测。schema或gain桥接字段存在，不签署实际混音、照片裁剪、跨存储保存或声音通过。
- Task0备份：以[回滚报告第7.2节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md#L111>)和[兼容报告第9节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md#L134>)最新记录为准：14个TGZ源296209107 bytes；baseline已验证6/14、282679486 bytes；其中既有082一份加本轮新增五份。另8份13529621 bytes为METADATA_UNSUPPORTED / os error1307，effectState:none、retry:never，目标未落盘；两link、真实browser键、完整profile离线重放仍open。旧矩阵“另13份open”仅是当时历史。
- 决策与下一步：文件所有权继续隔离，主会话独占整合构建；reviewer先对发布竞争原触发和恢复重启作独立裁定，发现项交原实现者最小修复并复测；UI开发者完成lazy/photo/audio后交接浏览器证据。正式WCU host-address受限保持原样，native、三臂性能、实际安装/双轨回滚全部not-run；正式切换继续以核心验收、用户态备份和回滚门禁为前置。

## 2026-12-06 01:21交接补录：ambient/crop closure与preview诊断

- Q-AMBIENT-CROP-01：独立closure有限pass。三原RED的portrait video/ultrawide video/portrait image现按cover居中source rect捕获，仍attached时capture恰好1次，随后wake并dispose。父侧四文件59 pass、0 fail、0 skip、exit0、180.0096ms；原reviewer零编辑272行fixture为23 pass、0 fail、0 skip、exit0、211.606ms。两批分列，不相加为整包验收。
- 关联身份：[ambient源](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js:236>) SHA bf13c620ffd2205354891cc70b0b2491b2c62546545977a8f1c678deea4a45f8；[原reviewer fixture](<F:/dsh插件工作区/.nexus-ambient-review-66325632.mjs:257>) SHA 5526b5772237a6dffff96e1e785562c903cfcc179a0ba052138179e8f4117bd8；完整命令与其余文件身份见[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。
- Preview诊断例外：[临时预览守卫](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:287>)改为`if (!ephemeral) diag(...)`；[真实isolated Host新测](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs:78>)比较Suite缺失模板fallback前后diag原始字节与config digest。父侧回传该新测实际RED后修复，邻近Studio routes组合总38＝37 pass、0 fail、1 skip、exit0；这是同一批结果，skip单列。本次只关闭该路径持久诊断回归，其他apply/runtime诊断不在覆盖内，不声明preview全局零I/O。
- 边界与下一步：上述closure到source/VM/Canvas API几何和资源释放；双RGBA backing-store预算不是RAM/GPU实测。PM仅改五份授权docs并校验，不重跑产品/测试/构建；真实GPU/像素/声卡、Desktop、三臂性能、浏览器备份、正式安装和双轨回滚继续单列。Studio原RED命令、diag 421→512 bytes、修后组合命令及Windows file symlink privilege not available已补链到[矩阵8.2](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)；执行原始输出工件SHA仍待补。
- 首次全量失败快照：父侧构建成功（engine 306597 bytes/13 parts/86 pristine；runtime 87401 bytes、软预算warning、硬限内），测试433＝431 pass、1 fail、1 skip。PM已局部实读[原日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-initial.log:442>)并stat SHA dd821f95a51168b96a53b8aeabae9719943f10d5bfac28ccd22f1a46ea83152d；01:27交接时唯一旧session断言的合同校正尚待复测；随后01:29新批次GREEN单列于下一条，初次失败历史保留。
- 01:29最终统一自动化GREEN：父侧fresh `npm test`回传exit0、433 tests＝432 pass、0 fail、1 skip、35018.2263ms、stdout/stderr未截断且stderr空。PM已核对[最终日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1.log:453>)41509 bytes/461行/SHA 8305e4b902ce63fc49ebedf79b308f4f9904df204eeb4ede1dcfedbdba6f9e8f；强化后的resident-owner原测试保留，相关定向41/41为父侧回传。构建体积同上，软warning保留，native/三臂性能/回滚继续not-run。
- 最新preview独审有限pass：父侧转交reviewer新鲜studio-host+routes 17/17、exit0、1184.0936ms；[树外fixture](<F:/dsh插件工作区/.nexus-preview-diag-review-66325632.mjs:29>)8/8、exit0、465.2471ms，SHA 6a16f2fbce91ebeaef9d1338efca481bb2e52fc902580aacaf708f1912a357af已OPS全文实读与stat确认。内存移除唯一guard的原产品测试重放为10 tests/9 pass/唯一预期1 RED、1110.5929ms；非ephemeral plan.json阳性恰追加1条Suite fallback。完整分批边界见[矩阵8.2.1](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)；其他apply/runtime诊断仍不在覆盖，不称全局零I/O。
- 433历史与后续：runtime合同复核41/41不是新的433批；父侧音乐review另有2条P2意见正在核实，可能产生补丁与再次build/test，既有433历史保留，不预报新树全量结果。该文档单元完成补录和格式/链接复核后释放五份文件，最终交付由父侧负责。
- 文档格式记录：md-format-fixer已调用，历史fix-log已读；五份授权文档按表格列数、围栏、标题留白、隐藏Unicode和本地链接检查。查出并修复2处旧引用：show.js源路径与package scripts越界行号（现为63）；仅改文档链接。最终计数与SHA以写后独立回读交付为准。

## 2026-12-06逐根因候选closure与音乐残余补录

- 范围：只追加本ledger、[SECURITY_REVIEW](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>)、[TEST_MATRIX](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)；Phase0 RED/confirmed/open、旧433及初始全量RED历史不改写。candidate closed不是fixed COMMIT或整产品签收。
- 66325632原reviewer经父侧转交五个fresh批次：source playback-session+playback-preview 21/21、110.628ms；Task1 30/30、557.885ms；Task4 22/22、847.7887ms；audio仅^Suite 10/10、113.7119ms；ambient 23/23、209.6199ms。各批exit0、0 fail、0 skip、stderr空。本文OPS已核入口、source:true及SHA；未重跑，不合计为整包。
- 逐根因candidate closed共13项：Q-STATE-01、Q-STATE-02（原P1）、Q-STATE-03、Q-DATA-01（原P1）、Q-DATA-02、Q-CAS-01、Q-PREVIEW-01（原P1）、Q-PREVIEW-02、Q-MEDIA-CAS-01、Q-SEED-CAS-01、Q-GENERATION-RECOVERY-01、Q-AUDIO-FX-01、Q-AMBIENT-CROP-01。原触发、fixture、SHA与边界单列于[矩阵第9节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)及安全复核候选表；无fixed COMMIT。
- 限定：STATE02三退出路径释放锁，DATA01备份失败3次save423且零write/迁移，PREVIEW01旧响应不抢owner；CAS/seed/media只限最终发布窗口及未决代阻用，不扩展到oldFD/kill/断电/任意写者线性化。Suite限真实playCue四RED组合，crop限三rect及attached后dispose，无GPU/音画签字。
- 音乐bc3f：父侧转交fresh 53/53（43 music+10 settings）、exit0、238.34ms；17ms纯内存33场景包含30兼容/原触发正向0断言失败与3残余负对照，非33项修复通过。12个期限场景与6位置冲突保护只作原根因限定closure，不并入上述13项；逻辑deadline不抢占同步storage。
- 新保留finding：Q-MUSIC-CAS-RESIDUAL-01，P2、VERDICT=confirmed、STATUS=open。bc3f实证最后verify后A覆盖B.index且补偿留下B.data/丢B.index、ownership getter比较后仍删除外部current、同字节ABA data被补偿删除三窗口；源码217–218注释不是修复。“任意跨tab交错不丢库”及全部音乐P2/全产品closed继续open，详见[残余finding](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>)。
- 独立的最新整包批次：父侧fresh `npm test` exit0、454 tests＝453 pass/0 fail/1 skip、34690.669ms，job bash-aa940075dff1434a已collect。[final日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-final.log:474>)经OPS核对43461 bytes/481行/SHA 802a514a6b20695f73bb3f826b13813822ac1cb5ed9f0268240a72f44fcd4aca；唯一skip仍为Windows文件symlink权限。engine 307966 bytes/13 parts/86 verifiedFiles，runtime 87401 bytes软warning仍在。旧433与初始RED保留；final日志的显式Git收录由父侧负责，本文不预报Git已收录。
- 当前music源码[550c-adapter](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:217>) SHA 9c02f4c2d59dd68bee3aae2747dcfcc0da78b7f872094542df5cac1c09b2c5bf；[music回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-music-cancel.test.mjs>) SHA dccfef7adc37a719496bd678b101a028de65df22943d056d0c2ccbaa799c6fde；五主源码、四fixture及source用例身份集中在矩阵9.3，逐文件SHA不冒充整包/loaded身份。
- 门禁不变：native/三臂性能/正式安装/browser真实存储/完整回滚open；6/14备份、8 TGZ、两link及完整离线重放缺口保留，不安装rc工程候选。本单元产品测试/build/安装/提交均0；写后按md-format-fixer检查Markdown、本地链接及SHA，并确认三份旧前缀保持不变。

## 2026-12-06 RC2 候选增量

- 主会话回传：Q-MUSIC-ROLLBACK-BASE-01 生产修复已进入当前候选工作树；本记录单元仅维护文档，未改源码。此前记录的 Q-MUSIC-CAS-RESIDUAL-01 是独立 finding，仍为 P2 confirmed/open。
- QUEUE-TEST-01 真实浏览器队列测试独立复核 pass；范围含有界 query 轮询及 held/pending 负对照。交接未提供该批计数、完整命令或输出工件 SHA，本记录不补造。
- 主会话回传 RC2 fresh `npm test`：exit 0，515 tests＝514 pass／0 fail／1 skip，36508.3541 ms。skip 原因未随本次交接提供，仍单列为 skip。
- 主会话回传构建：engine 327059 B／13 parts／86 verifiedFiles；runtime 87401 B，软预算 65536 B warning、低于硬预算 98304 B。该体积不是性能测量。
- 首个 RC2 tarball 是文档修改前生成的历史尝试：`C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.9.0-rc.2.tgz`，271696932 B，SHA-256 `a959b994154a54989274b760f7f108ee792ec0f38704cf5b53a1712a1b24355c`，npm shasum `3d36e606ca192325b028ed11be1121bbe5dabb87`。
- 主会话回传 `npm run test:package` exit 0（6/6）；隔离 CLI 更新 `nexus-090-rehearsal` 到 RC2 exit 0；`npm run verify:installed` exit 0。验证层为 `installed-package-with-synthetic-Cordis-context`，`browserVerified=false`，13 routes、5 clips／7 savers；550C frame／engine HEAD／UEG HEAD 均 200，boot 87401 B，`dump-config` 包含 `dsh-boot-nexus`。
- 以上是安装包搭配 synthetic Cordis context 的验证，不是 RC2 实际 Cordis Loader、真实 GUI 或 native 验收；这些层保持 not-run。正式 desktop 仍 0.8.2。
- 此包早于本轮文档变更，当前文档冻结后须重新 build/pack 并复做 package test、隔离安装和 verify:installed。最终 digest 只写包外 RC2 receipt。正式/native、三臂性能、完整 profile 与 browser 数据备份、双轨回滚仍 open；Q-MUSIC-CAS-RESIDUAL-01 仍为 P2 confirmed/open。RC1 logs、receipt、FINAL_DELIVERY 与既有批次保持历史快照。

