# Nexus Studio 需求追溯与验收矩阵

更新：2026-12-06父侧交接补录。用途：实施、独立复审、候选准入逐项核对。第2节与第7节保留各原批次历史，第8节记录Q-AMBIENT-CROP-01独立有限closure及Suite预览诊断实际RED后的限定回归；第11节记录RC2音乐修复、队列复核及全量自动化增量。定向结果不提升为完整REQ或候选整体验收；native、性能和回滚仍为not-run。

## 1. 来源、状态与证据层

- U：主会话于 2026-12-05 22:21:57 回传的 checkpoint User full upgrade contract（原 m03739）意图转述，明确不是逐字引文。保留原 Phase0–12 编号由主会话维护，本表 REQ-ID 是稳定验收编号，不重新发明原 Phase 内容。
- BA：[基线审计](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/BASELINE_AUDIT.md>)；PL：[实施计划](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/NEXUS_STUDIO_PLAN.md>)；AR：[架构合同](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ARCHITECTURE_REVIEW.md>)；UI：[UI设计系统](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/UI_DESIGN_SYSTEM.md>)。表内数字为这些设计基线的行号，后续编辑以 REQ-ID 与标题追溯为准。
- F1：主会话已冻结导入导出、reset、跨 JSON/localStorage 保存补偿；详见[配置兼容合同](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)。F2：先在隔离完整 Desktop profile 做 native 候选，再满足数据/回滚门禁后正式切换。
- 状态：recorded=主会话已有记录；confirmed-baseline=0.8.2缺陷有复现；baseline-pass=0.8.2对应测试通过；not-run=本项尚未执行；failed=实际断言失败；pass=同候选身份、同层工件证明通过。skip 单列，保持原因，不计为通过。

| 层 | 覆盖对象 | 能签署的事实 | 仍需下一层的事实 |
| --- | --- | --- | --- |
| E0 | 静态源/文件SHA/合同 | 代码与磁盘身份、接口、来源 | 执行行为和视觉音频 |
| E1 | Node行为与包重建测试 | 用例实际断言、exit、回归 | 浏览器/完整Host/正式桌面 |
| E2 | 真实React/Edge MemoryHost | 真DOM、交互、编解码、CSS容器 | 真实保存后端、真实播放和OS音频 |
| E3 | 实际rc.1 Cordis/WebServer隔离组合 | 真路由、生命周期、资源与授权组合 | 完整shell/preload/桌面冷启 |
| E4 | 完整Desktop与系统 | 已加载身份、音画、DPI、焦点、OS资源 | 正式profile实际安装仍另记 |
| E5 | 正式profile受控切换 | 正式安装/加载身份、数据与其他插件保留 | 稳定运行观察按实际记录 |

## 2. 新鲜0.8.2基线：不挪作候选结果

| 项 | 已记录结果 | 证据与限制 |
| --- | --- | --- |
| npm test | 171 tests / 170 pass / 0 fail / 1 skip；exit 0；35407.3299 ms | 主会话2026-12-05本轮记录；skip=Windows file symlink privilege not available；不是启动性能 |
| React/ReactDOM18.3.1 + Edge | 22项交互检查；exit 0 | MemoryHost、preview只记录；含QR/256x256照片/18与23秒WAV/320与390px；不证明新UI |
| 浏览器工件 | 410972 bytes；SHA256 8bd753ca97d7036d34575b196fb2de8d48b816ab702b9f7a818dc203426427c2 | [本地基线报告](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/browser/unified-card-report.json>)；PM本轮OPS stat已复核身份；合成媒体不整包打印 |
| 正式桌面/声音/GPU/DPI/冷启/加载版本 | not-run | WCU_POLICY_DENIED: this address belongs to the DSH host；不换通道规避 |
| 完整浏览器用户态备份 | open | dsh-550c-boot:* 真实曲库/照片/QR尚未导出 |

### 2.1 Task1定向证据（主会话报告，独立复审pending）

2026-12-05 22:41:19收到：新增配置repository 7项与config 3项先RED 10 fail，后GREEN 18/18；真实Host studio 3项先RED（404 / CAS实际200 / 404），后GREEN；联合config/routes 29/29，751.5529ms，exit0。覆盖读取/备份失败原字节、CAS与外部编辑/写失败恢复、media/advanced未知扩展、schemaVersion2保持、GET schema/defaults/capabilities和内存preview会话。主会话报告draftPreview=true、mediaImport=false，临时Suite最多8会话、TTL300000ms、隔离frame子路径。

测试锚点：[配置repository测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config-repository.test.mjs>)、[Host Studio测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs>)。本报告没有重跑；原始精确命令、输出工件SHA与独立复测仍待整合者附上。该局部green不覆盖550C跨存储补偿、完整候选/新导航/真实音画，不关闭REQ全项。

## 3. 逐项可检查验收

| REQ-ID | 需求/设计来源 | 目标行为 | 责任边界 | 验收方法与通过标准 | 当前状态 |
| --- | --- | --- | --- | --- | --- |
| REQ-BASE-01 | U0 / BA7–20 | 真实源码/Git/安装/加载态、host、三链、数据、license、测试release盘点；finding含P0–P3、行号、触发、影响、修法 | PM/整合 | E0静态+E1自动+E4原生分层；Git脏快照与文件全量对照；逐finding复现 | 部分recorded；加载态/原生not-run |
| REQ-BOUND-01 | U0 / PL15–19 | 只改本插件；保宿主、其他插件、用户数据、86 pristine源与license；无上传/遥测/管理员权限/全局污染 | 整合/独审 | 变更路径及包前后diff、进程权限、外联/副作用审查；正向功能与边界测试 | 候选not-run |
| REQ-CONF-01 | U配置 / PL40–44 | schema逐键给默认值/type/range/enum/units/deps/activation/storage/migration；host/client共用真源 | 配置 | 配置字段清单逐项映射UI/plan/runtime；边界值、条件禁用原因与默认值一致 | not-run |
| REQ-CONF-02 | U迁移 / AR16 / PL18 | 保0.8.2/legacy/unknown/extensions/模板/身份/照片QR/曲库/启用池；迁移幂等 | 配置 | CONFIG_COMPATIBILITY的每域夹具两次迁移、保存重启、0.8.2快照回退 | not-run |
| REQ-CONF-03 | Q-DATA-01 / PL26,42 | 损坏备份copy EIO、非ENOENT读取失败时原字节保留；准确报告backup状态 | 配置/独审 | 注入EIO/EACCES/损坏JSON；磁盘SHA与内存默认值分开；零覆盖 | confirmed-baseline；Task1定向reported-green，独审pending |
| REQ-CONF-04 | U保存 / AR16 / F1 | 原子保存；写失败不推进baseline；550C先LS事务、host失败/CAS409补偿；draft保留 | 配置/UI | rename/浏览器拒写/配额满/LS回滚失败/HTTP409组合；恢复旧值或明确partial-failure | not-run |
| REQ-CONF-05 | U编辑 / Q-UI-02 / PL23,63 | draft/saved/effective分离；dirty/save中再编辑/乱序回包/跨窗口冲突 | UI/配置 | 暂停保存响应后再次编辑；旧响应只确认提交快照，新编辑仍dirty；409保draft | confirmed-baseline；修复not-run |
| REQ-CONF-06 | U导入导出重置 / F1 | nexus-studio-config/v1只含Nexus JSON；旧裸config可导入；validate/normalize内存；reset保曲库/素材/unknown/legacy | UI/配置 | 合法/坏格式/未知字段/超限导入；导入及reset零写，保存后兼容；导出无browser私有内容 | 合同冻结；实现not-run |
| REQ-PREV-01 | U预览 / Q-UI-01 / AR17 | 未保存预览仅临时plan；不写JSON/频率/用户存储/媒体/迁移 | 配置/运行/UI | 操作前后JSON+local/session storage+media SHA；包含成功、失败、取消路径 | Host侧Task1定向reported-green；runtime/storage端到端not-run |
| REQ-PREV-02 | U550C / AR20–21 | 550C外层与嵌套UEG共享临时storage facade；原键只读fallback，所有写删只进内存 | 运行 | 设置临时照片/QR/文字/音频偏好，真实引擎读临时值；退出后真实键逐值一致 | not-run |
| REQ-PREV-03 | U禁用预览 / AR18–19 | disabled仍可显式预览；Promise结果started/reason；旧入口兼容，结束恢复已保存服务 | 运行/UI | enabled=false下预览、结束、错误、切换；enabled持久值不变，常驻服务按saved plan恢复 | not-run |
| REQ-OWNER-01 | U单owner / Q-PREVIEW-01 / AR18,25 | rapid重复/乱序load/切换/abort/dispose后旧响应不复活；最多1owner/root/媒体组 | 运行/独审 | 受控乱序Promise与真实事件；20轮重复预览；跟踪owner、DOM、媒体、timer、listener | confirmed-baseline；修复not-run |
| REQ-FSM-01 | UFSM / AR25 | prepare/play/skip/abort/dispose/error；Esc/close/disable/reload/HMR/pagehide/exception/timeout幂等终止 | 运行 | 状态迁移与每条终止路径行为测试；根层/锁/音频/计时器/监听器归零；主界面可交互 | not-run |
| REQ-FSM-02 | Q-STATE-01/02 / PL24,52 | idle距最后活动计时；空池/全禁用/decode或video error退出屏保释放层与锁 | 运行/独审 | 生产normalize接受的配置触发；退出后键鼠能操作，无黑层/滚动锁/残留音频 | confirmed-baseline；修复not-run |
| REQ-FSM-03 | Q-STATE-03 / AR25 | session/daily频率只门禁片头；屏保/壁纸/指针常驻服务仍建立 | 运行 | 首次、同session、跨session、同日/跨日；预览不消费次数；活动唤醒服务正常 | confirmed-baseline；修复not-run |
| REQ-FSM-04 | U可见性 | focus/blur/minimize/hidden/sleep/wake按有界策略暂停或退出；恢复不补播失效回调 | 运行/原生验证 | 自动visibility夹具与真实最小化/休眠唤醒分层；焦点/时钟/音频/资源状态逐条断言 | not-run |
| REQ-ENG-01 | U保真 / AR27 | Animation仍用原video表现；不把设计时长当性能回归，不删片替代优化 | 运行/原生验证 | 同素材同设置帧/幕次/事件时间线对照、自然结束/skip/异常完整播放 | not-run |
| REQ-ENG-02 | U保真 / Q-TEMPLATE-01 / AR27 | Suite原幕次与品牌/Bigfish/UEG模板；custom同ID读取与列表均用户优先 | 资源/运行 | 同ID自定义模板、缺失/损坏模板、原流程播放；列表与实际解析同一路径 | confirmed-baseline；修复not-run |
| REQ-ENG-03 | U保真 / AR20,27 | 550C模式/方案/原生身份卡/UEG保持真实视觉与流程，UEG纯本地模拟 | 运行/原生验证 | 各原流程/Enter/Esc/自然结束/照片QR/音乐；无真实系统锁屏或身份认证副作用 | not-run |
| REQ-ENG-04 | U随机固定 / AR27 / PL76 | fixed正确；random原Animation/Suite语义，random-all三引擎；avoid-repeat仅显式可选 | 运行 | 固定种子/边界随机数/空启用池/禁用项；概率与启用集合断言，统计只是补充 | not-run |
| REQ-UI-01 | U八区 / UI7–9 | 保原单卡全宽入口；八区内部导航、真实overview捷径、字段唯一编辑位置 | UI | 真实React点击导航/捷径并读真实值，只有1 .dbn-cfg，未新增settings页面 | not-run |
| REQ-UI-02 | U视觉 / UI13–15 | subdued cyan、明暗主题、透明壁纸局部opaque、语义卡片；样式仅.dbn-cfg | UI/原生验证 | 高亮壁纸、明暗主题、引擎前后截图/对比度；宿主与原引擎样式无污染 | not-run |
| REQ-UI-03 | U控件 | slider+number/color/time/advanced/help/disabled reason/pathcopy+真实支持open/confirmation/search | UI/资源 | 逐控件用户事件→模型→有效plan；禁用原因可读；路径来自host、open有真实能力才启用 | not-run；部分能力待冻结 |
| REQ-UI-04 | U草稿 / UI25–27 | persistent toolbar；reload保可撤销draft、undo、reset module/all、校验摘要；曲库即时语义明确 | UI | 保存中编辑、切区、搜索切区、回读、撤销/重置；预览不调用save；即时删除卡内确认 | not-run |
| REQ-UI-05 | U无障碍 / UI21 | 键盘roving tabindex/方向/Home/End/手动激活；隐藏面板inert；错误聚焦、预览恢复焦点 | UI | 真实React/Edge键盘路径；焦点不丢不困、标签稳定、live状态、曲目删除聚焦邻项 | not-run |
| REQ-UI-06 | U尺寸 / UI19,33 | 1280x720/1920x1080/2560x1440/3840x2160；Windows100/125/150/200%；320/480/640卡宽 | UI/原生验证 | CSS容器尺寸与Windows DPI分别记录；无横溢/toolbar遮挡/焦点裁切；reduced-motion | not-run |
| REQ-ASSET-01 | U素材 | 真实启用池；search/filter/sort/grid-list/batch enable/preview/import/rescan与状态反馈 | 资源/UI | 同名/缺失/禁用/全空/导入后刷新；仅启用项参与播放；不删除原始文件 | not-run；API待冻结 |
| REQ-ASSET-02 | U素材 / AR27 | 有限lazy缩略图与probe；name/type/duration/resolution/size/codec/status来自实际元数据 | 资源/UI | 大目录、并发上限、取消、过期结果；初次进入不全量解码；坏codec有明确状态 | not-run；队列预算待冻结 |
| REQ-ASSET-03 | U媒体 / PL73 | 受控导入、duplicates/permission/quota/symlink/缺失/坏codec；MIME/range/trust沿用 | 资源/独审 | 受控目录内写；路径/符链和体积/数量边界实测；部分失败可恢复，原件SHA不变 | not-run；边界合同待冻结 |
| REQ-ASSET-04 | U4K/AV1 / AR27 | 4K/AV1只按实际浏览器能力和播放结果报告 | 原生验证 | 合法4K/AV1样本真实load/decode/first frame及失败降级提示，扩展名不充当支持证据 | not-run |
| REQ-AUDIO-01 | U全部音频 / PL75 | 清点Animation/Suite/550C/屏保所有音源；master/per-type/mute/audition/stop/switch | 运行/UI | 逐音源记录有效gain/来源/loop，实测试听与停止，切换不叠加/泄漏；无后端能力不假接线 | not-run；跨源音量合同待补 |
| REQ-AUDIO-02 | U音频 | fade/crossfade/duck/loop生命周期；自动播放阻止与不可解码可见且主界面可用 | 运行/原生验证 | 状态切换、fade期间stop/dispose/睡眠唤醒；峰值/听感真实记录，假Audio只验调用 | not-run |
| REQ-AUDIO-03 | U容量 / AR31 / BA40 | 先调查原3.6MB，再变更；保3774464字节单曲/总曲库上限及原track ID/键 | 资源/UI | 原始bytes与base64/浏览器quota分列；边界±1、同名、长曲、rename/duration/capacity；失败保旧值 | 保原限额已决策；测试not-run |
| REQ-ID-01 | U身份 / UI29 | 本地photo format/size/decode/crop与256x256输出，QR生成/读取400字符；不外传 | UI/独审 | 真实图片/损坏格式/尺寸边界/裁剪；QR编码解码与显示一致；网络观察无内容外传 | not-run；裁剪交互合同待补 |
| REQ-SERVICE-01 | U常驻 / PL76 / BA42 | screensaver不是锁屏；wallpaper/pointerEffect实际消费配置，用户活动恢复 | 运行/UI | 场景切换、壁纸透明/明暗、pointer开关、screen saver唤醒，验证有效runtime而非字段存在 | not-run；基线wallpaper未实现 |
| REQ-HOST-01 | U宿主 / Q-OWNER-01 / PL17 | rc.1真实扩展/路由/preview协议；Nexus与legacy两种注入顺序最终唯一owner | 配置/运行/独审 | 真实Cordis组合与顺序夹具；dispose后404、reapply一份注入；全Desktop另验 | confirmed-baseline；修复not-run |
| REQ-SEC-01 | U安全 | path/import/symlink/quota/config/XSS/text/QR/link/IPC/permissions/temp/cache/log/supply-chain逐边界 | 独审 | 每发现给角色/输入/触发/影响/源码行/修法；P0–P3；仅字符串命中记候选；避免完整URL/私有内容日志 | incomplete；候选待验证 |
| REQ-PERF-01 | U性能三臂 | disabled/082/new同机同素材同配置多轮；各引擎CPU/GPU/RAM/first-frame/settings/library/idle/dispose/增长 | 验证/PM | PERFORMANCE_BENCHMARK预登记方案、原始样本、成对差值、设计时长与开销拆开；无采集权限not-run | not-run |
| REQ-TEST-01 | U行为测试 / PL82–84 | config+migrate/FSM/mutex/random/media/audio/saver/draft/preview/host/dispose与全部故障类覆盖 | 实现/验证 | 失败回归→修复→同用例green；全套与包测试；断言实际行为、不用字符串计数替代 | 082 baseline-pass；candidate not-run |
| REQ-REVIEW-01 | U独立对抗 / PL80–84 | 独立审查→最小修复→原触发复测→同候选整合；P0/P1清零才稳定发版 | 独审/整合 | finding-ID连到commit/用例/exit/工件；复审非本人实现，无弱化断言或未解决阻断项 | not-run |
| REQ-ENV-01 | U真实DSH / PL89–91 / F2 | 隔离完整Desktop候选先于正式切换；所有模块/现数据克隆/三播放/声音/身份QR/素材/屏保 | 原生验证/整合 | REAL_ENV_ACCEPTANCE逐用例证据；MemoryHost/服务组合不代签；真实环境受限即not-run | not-run；WCU_POLICY_DENIED |
| REQ-ROLL-01 | U回滚 / BA8–13 | 源码/config/media/music/photoQR/模板/安装依赖可回滚；save-reload/restart/disable-enable/rollback | 整合/PM | ROLLBACK全新与082数据克隆双轨演练；其他插件实际文件/解析图对照；browser域缺口保持open | 文件备份recorded；全态not-run |
| REQ-PKG-01 | Urelease / PL89–91 | 可复建0.9.0-rc.2、86上游源/license、tarball/SHA；源码/包/安装/加载身份一致 | 整合 | 真实pack解包build、版本/入口/meta对照；主会话独占生成物与正式安装 | 首次包与synthetic Cordis安装校验已回传；文档后最终pack/身份重验待做；真实Loader not-run |
| REQ-DELIVERY-01 | U文档交付 | 指定11文档+README/devdocs；dashboard版本状态/findings/架构UI/兼容perf测试安全/native/packageSHA/Git/rollback/open | PM/整合 | 交付清单每项指向现有工件，阶段日志有发现/改动/决策/测试/风险/下一步；最终Git提交无push | 本五文档draft；最终not-run |

## 4. 用例组与实际入口

每个REQ至少关联1个具体行为用例；测试文件存在不代表REQ通过。实现者在同候选下填 case-ID、真实命令、exit、工件SHA、环境和评审finding。对 Q-STATE-01/02/03、Q-PREVIEW-01、Q-DATA-01、Q-UI-01/02、Q-OWNER-01、Q-TEMPLATE-01，必须保留原触发的失败与修复后证据。

| 用例组 | 现有锚点 | 扩展方向 |
| --- | --- | --- |
| UT-CONFIG | [配置测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config.test.mjs>)、[路由测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/routes.test.mjs>) | copy/read/rename故障、CAS409、preview零写、unknown round-trip |
| UT-RUNTIME | [运行测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/runtime.test.mjs>)、[550C运行测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-runtime.test.mjs>) | owner/FSM/idle/frequency/乱序/disabled preview/终止路径 |
| UT-550C | [550C设置测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-settings.test.mjs>)、[引擎测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-engine.test.mjs>) | 临时facade含UEG嵌套、LS补偿、原流程 |
| UT-UI | [统一卡行为测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/unified-card.test.mjs>) | 八区/dirty/editRevision/导入重置/持久工具栏/键盘 |
| UT-ASSET | [资源测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/assets.test.mjs>)、[播种测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/seed.test.mjs>)、[Suite测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/suite.test.mjs>) | bounded queue、重复/缺失/启用池/自定义模板优先 |
| HOST | [真实服务组合测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/host-550c.test.mjs>) | Node24 registerHooks、真实rc.1服务，不签Desktop |
| PACKAGE | [真实打包测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-package.test.mjs>) | npm入口、真实pack/extract/build、86源篡改/缺失 |

```bash
# 未来仅由整合者在候选隔离副本执行；本轮PM未运行这些写产物命令。
npm test
npm run test:package
node scripts/verify-unified-card.mjs --interactions --channel msedge --artifacts ABS_ARTIFACT_DIR
node scripts/verify-host-550c.mjs
# 仅全新数据夹具：verify-installed硬编码5个clips+7个savers，不能用于任意现有数据。
DSH_PROFILE_DIR=ABS_ISOLATED_PROFILE DSH_HOME=ABS_FRESH_HOME npm run verify:installed
```

脚本/包声明见[package scripts](<F:/dsh插件工作区/_work/nexus-550c-20261203/package.json:63>)。build/test/prepack会改生成物；Node22.19是包声明最低版本，真实服务组合脚本的registerHooks要求Node24。此任务没有重复主会话的构建/测试。所有长进程记录job-ID并收集结果；不使用尾随后台符号，不另起服务器冒充当前59632。

## 5. 最小依赖、角色与复审闭环

1. 封存0.8.2与原需求追溯 → 冻结配置/preview合同。
2. Task1配置、Task2运行、Task3 UI按已有文件所有权并行；新媒体API和同文件runtime改动等明确交接。
3. 合流后跑配置/保存补偿/临时preview端到端，再补素材、音频和常驻视觉；每工作单元30–60分钟且一个可测结果。
4. 同候选自动分层验收 → 独立对抗复审 → finding最小修复 → 原用例复测 → 集成回归；合格实现由独立审查者评判。
5. 隔离完整Desktop native与三臂性能 → 0.8.2克隆升级/回滚 → 核心门禁；全部满足后才进入正式profile切换与最终Git提交。包准备可并行，不提前签署native或rollback。

实现者填写改动/测试，不自签独立复审；PM维护REQ覆盖与open项；整合者独占生成物、共享入口、最终包及正式profile。阶段记录必须有发现、改动、决策、测试、风险、下一步，追加到[进度ledger](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/NEXUS_STUDIO_PROGRESS.md>)。

## 6. 已上报的计划缺口与决策

| GAP | 事实 | 处理/归属 | 发布影响 |
| --- | --- | --- | --- |
| GAP-CONTRACT-01 | 原架构没有配置导入导出/reset/跨域保存失败完整合同 | 主会话F1已冻结；配置文档明确测试；实现待验 | 完成前相关REQ保持not-run |
| GAP-ASSET-01 | 媒体导入/rescan/元数据/重复/配额/队列API未冻结 | 主会话读完现有assets后冻结；PM不猜响应或造按钮 | 素材中心全功能保持open |
| GAP-AUDIO-01 | master/per-type/mute/audition及跨源gain优先级尚无具体合同 | Task4确认实际能力与原语义，REQ-AUDIO-01逐音源验收 | UI存在控制不等于有效声音 |
| GAP-ID-01 | 256x256照片输出已定，用户要求的format/size/crop交互尚未细化 | UI/资源制定最小本地处理合同并验证 | 身份功能保持open |
| GAP-NATIVE-01 | 正式核心验收前又禁止正式切换存在顺序依赖 | F2明确隔离完整Desktop先验；不以E2/E3替代E4 | 当前WCU缺口维持候选 |
| GAP-BACKUP-01 | Suite文件/模板清单与快照已补；真实browser键、启动额外覆盖、file/link完整快照与映射仍缺 | E0续查与父快照已记录；剩余由整合者本地补证 | 不签完整用户态可回滚 |
| GAP-PERF-01 | 旧plan只写082与new，原需求含disabled第三臂 | 性能文档采用三臂；数值预算须采样前冻结 | 未测不给性能通过 |

### 格式检查记录（本项目范围）

2026-12-05已调用md-format-fixer并核对其fix-log。Found：一个REQ引用含隐藏零宽字符；Fixed：恢复REQ-AUDIO-01字面量；Root cause：生成文本混入不可见Unicode。分页核对五报告表格列数/空行/围栏，44个REQ-ID无重复，16个兼容和21个native用例。共享技能fix-log位于其他已安装插件，本任务只获准改五份报告，因此记录留在本项目，不改该插件文件。

当前结论：0.9.0-rc.2全量自动化及首次tarball/synthetic Cordis安装验证见第11节；该tarball早于本轮文档变更，最终重打包与安装验证待做。RC2实际Loader、native、性能、升级回滚及整体独立复审仍未签收。Task1定向报告单列于2.1，不外推为全项通过。

### Phase0续查补证（2026-12-05，E0不提升为E4）

- 实际profile磁盘boot-nexus条目未配置configFile/mediaDir；持久apply日志记录默认home/config/media；进程环境、附加--patch和当前加载身份仍待验。详见[配置续查第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)。
- Suite原配置及custom-mw4issgp完整目录已由父OPS补入原baseline；PM逐项核对3个文件SHA，包含manifest及其引用assets视频，新增logical8394179 bytes。仅关闭此文件备份子项，不签C12/C16或N03/N20通过。
- 正式manifest14个file TGZ源全部存在且已hash；Nexus082包在原baseline已有同SHA副本，另13个副本与2个link完整目标/实际安装映射仍open。两安装入口OPS no-follow为PATH_RESTRICTED，原样保留缺口。[回滚第7节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md>)列完整路径链、bytes、SHA与计划子目录。
- 原baseline Cordis覆盖与live全文件SHA已漂移，但Nexus块相同；不覆盖原baseline，不归因为Nexus改动，切换前另建带时间快照。浏览器真实键、离线全profile重放、native、三臂性能与实际回滚继续open/not-run。

## 7. 2026-12-06 00:06交接增量：当前证据与未闭环

本节是本轮最新增量；第2、3、6节及Phase0续查保留其记录时点，不改写旧历史，也不把44个REQ整体改为pass。主会话于00:06:49回传执行结果，PM本单元只用OPS读源码、测试和既有报告并维护两份文档；没有重跑产品测试或full build。reported-green / reported-independent-closure表示执行方回传，E0-checked表示本轮读到代码与实际断言，review-pending表示独立裁定未到。原执行命令、完整输出及其SHA、逐组exit和skip明细待主会话补齐，文件SHA不冒充运行报告SHA；并行工作树的逐文件快照也不冒充同一冻结候选或已加载身份。

### 7.1 增量追溯表

| 证据ID / 关联REQ | 本轮实际读到的锚点 | 执行状态及作用域 | 仍待闭环 |
| --- | --- | --- | --- |
| EV-UNICODE / REQ-ASSET-01、REQ-ASSET-03 | [原样名称身份键](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/asset-repository.js#L13>)；[Unicode rescan/restart及import字节断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/asset-repository.test.mjs#L233>)；[独审Unicode原触发](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs#L62>) | 主会话回传19/19、独立2/2 closure；本轮E0-checked，未独立复跑；2/2是Unicode子项，不与19相加 | 完整输出/exit/skip与候选身份绑定；不据此关闭发布CAS、全部素材或REQ全项 |
| EV-GENERATION / REQ-CONF-04、REQ-ASSET-03、REQ-TEST-01、REQ-REVIEW-01 | [发布接口](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js#L16>)；[registry调用](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/asset-repository.js#L100>)；[seed调用](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/seed.js#L115>)；[发布回归断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/generation-publication.test.mjs#L17>) | 主会话回传3个顶层case先RED，后媒体/seed/真实Host组合36/36；新文件3个顶层加5个nested共8个计数，已含在36；本轮E0-checked | 缺少link能力、capture/final-link竞争、EIO恢复断言已存在；独立CAS closure为review-pending，保留恢复失败后重启等独审裁定；整组不记done |
| EV-LIFECYCLE / REQ-OWNER-01、REQ-FSM-01至04、REQ-PREV-01至03 | [session故障定义](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs#L25>)；[preview故障定义](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-preview.test.mjs#L16>) | 原Task2批次回传86 pass / 1 skip；本轮只读故障用例，当前工作树未重跑 | 原输出与skip具体原因待关联；完整生命周期、三引擎真机及当前整合回归继续open |
| EV-STUDIO / REQ-UI-01至06、REQ-ASSET-01至02、REQ-ID-01 | [媒体交互断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/unified-card.test.mjs#L520>)；[可见性双槽队列](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/index.js#L955>)；[真实React/Edge测试定义](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-ui-browser.test.mjs#L70>) | 主会话回传媒体UI28/28；本轮E0-checked；lazy/browser/photo/audio仍进行中 | 队列实现有并发2、不可见取消、8秒超时，测试定义有离区取消与重入；尚无本轮浏览器结果。照片裁剪、完整音频交互、DPI/真实桌面仍待验 |
| EV-CONFIG-AUDIO / REQ-CONF-01、REQ-CONF-04至05、REQ-AUDIO-01至02 | [config提交边界测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config-commit.test.mjs#L44>)；[gain schema与实际Host草稿测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/audio-plan.test.mjs#L10>) | 主会话回传部分RED待dev；本轮只核对定义，无新的green裁定 | external-edit/捕获恢复/跨存储补偿、gain计算与550C act传递逐用例修复复测；真实声音和生命周期仍not-run |
| EV-BACKUP / REQ-ROLL-01、REQ-BOUND-01 | [14个源与备份映射](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md#L111>)；[最新备份数量](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md#L134>) | 最新已验证6/14，共282679486 bytes；另8份13529621 bytes未落盘。前文“另13份open”是旧快照 | METADATA_UNSUPPORTED / os error1307、effectState:none、retry:never；两link、真实browser键、完整解析输入与离线重放仍open；R01至R10未执行 |
| EV-NATIVE / REQ-ENV-01、REQ-PERF-01、REQ-PKG-01 | [真实环境门禁](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REAL_ENV_ACCEPTANCE.md>)；[三臂性能协议](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/PERFORMANCE_BENCHMARK.md>)；[双轨回滚](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md>) | WCU_POLICY_DENIED: this address belongs to the DSH host；受限事实不换通道；native/perf/实际安装回滚仍not-run | E1/E2/E3只签各自层；未满足完整Desktop、数据备份及回滚前置时保持正式安装 |

### 7.2 本轮读取身份（SHA256，E0）

以下仅固定本轮所读文件，既不是整树归档，也不是测试运行工件。源码仍由其他所有者并行开发；后续执行/复审须重新记录被测身份。

| 文件锚点 | SHA256 |
| --- | --- |
| [generation-publication.js:16](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js#L16>) | 0fbc7f4a81c412f9bf06065875644de68da66b8c461ae6466d19669752cc77eb |
| [generation-publication.test.mjs:17](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/generation-publication.test.mjs#L17>) | 411f965275733dbc521d7a4375a98c364b1582a8d69715ee35402d496f23f2d2 |
| [asset-repository.js:13](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/asset-repository.js#L13>) | bb193accb42fd6112c00297788a91f80f703996728182958fd16546c830999d6 |
| [asset-repository.test.mjs:233](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/asset-repository.test.mjs#L233>) | 4d65b5be2c95c69fcdd38bd60863c7de55b0a6ba57138dc4251a32ffd934c6b4 |
| [独审fixture:62](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs#L62>) | 9933aa6bf624a6f8eea8f69db52bbc536cc6fea3d43dde6edee681288c5adf6b |
| [client/index.js:955](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/index.js#L955>) | 93af62c8caa333c476216d32871b5e9e50270db8d3b4dcbf65afb3170145ea2d |
| [unified-card.test.mjs:520](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/unified-card.test.mjs#L520>) | 53d82506919df9f76bea6b2e8176d125fa3e64cd200174435eab42a8836de299 |
| [studio-ui-browser.test.mjs:70](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-ui-browser.test.mjs#L70>) | 7da4a69ab3c6ad805ea4bc13d97b7732b7b32521328717739a0e5f954d679abd |
| [config-commit.test.mjs:44](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config-commit.test.mjs#L44>) | 38e97fb305e04f47d2b35ae4428feaa5ad7b956663146b7af9e91ba949c6b689 |
| [audio-plan.test.mjs:10](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/audio-plan.test.mjs#L10>) | 7e9b60c3c527cf438f042c6a666c5ace5ebc4623cf1d411fa53ab3fc514e9dd7 |

### 7.3 最小依赖与关闭条件

- 发布竞争：reviewer对原触发、缺少link、capture/final-link、EIO及恢复失败后重启作独立裁定 → 原实现者按finding修复 → 原用例与相邻媒体/seed/Host复测 → 主会话绑定同一候选与输出。Unicode reported-independent-closure只关闭其子项；共用接口的注释也明确保留旧可写句柄与掉电持久性的保证边界。
- UI可与发布复审并行，仍限原文件所有权：完成lazy/browser/photo/audio → 新增浏览器原输出和工件身份 → 当前候选整合。[浏览器测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-ui-browser.test.mjs#L10>)采用独立fixture与headless Edge，preview有stub，第二项网络媒体受控；即使该层green，也仍需E4视觉/声音/DPI证据。
- 备份只引用最新[回滚报告](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md#L158>)，保留8个元数据错误和两link缺口；本单元没有重试复制或改另外三份报告。真实browser备份、完整隔离环境、native和性能/安装回滚继续作为正式切换前置。
- 本增量只更新本矩阵与[阶段ledger](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/NEXUS_STUDIO_PROGRESS.md>)；旧历史原样保留。Markdown检查与写后读回作为文档自身检查，不计入产品测试数字。

## 8. Closure增量：屏保cover与预览诊断（2026-12-06父侧交接）

本节为当前限定增量，第2节及第7节仍是原批次历史；44条REQ的完整验收状态未据此整体提升。执行数字由父侧回传，PM只用OPS核对当前源码、断言与文件SHA，未执行产品测试、构建、安装或原生演出。

### 8.1 Q-AMBIENT-CROP-01：独立closure有限pass

Q-AMBIENT-CROP-01为独立closure有限pass：[当前cover裁剪](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js:236>)按媒体内在尺寸与视口计算居中source rect，再以9参数drawImage同步捕获；[捕获后立即wake](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:496>)保持capture在renderer仍attached时恰好一次，随后wake并dispose媒体。三原RED对应portrait video、ultrawide video、portrait image的source rect分别为[0,656.25,1080,607.5]、[640,0,1280,720]、[0,546.875,900,506.25]。父侧四文件定向回归59/59、exit0；原reviewer零编辑fixture独立复测23/23、exit0。该crop指屏保退出快照的cover构图，不是identity照片编辑器；裁定只到source/VM/Canvas API几何及资源释放，不涵盖GPU、真实像素、声卡、Desktop或整包。详见[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)的命令、时长、范围与SHA。

| 执行方与证据层 | 实际命令与cwd | 父侧回传结果 |
| --- | --- | --- |
| parent，source/VM行为回归 | cwd `F:/dsh插件工作区/_work/nexus-550c-20261203`；`node --test test/saver-exit-runtime.test.mjs test/ambient-runtime.test.mjs test/playback-session.test.mjs test/playback-preview.test.mjs` | exit0；59 pass、0 fail、0 skip；180.0096ms |
| 独立reviewer，source/VM/Canvas API几何 | cwd `F:/dsh插件工作区`；`node --test --test-reporter=tap .nexus-ambient-review-66325632.mjs` | exit0；23 pass、0 fail、0 skip；211.606ms；原fixture零编辑 |

原reviewer的23项含3条crop负例修后正例与其余20项：三种指针合计240000次pointermove、≤12 marks、≤1合并rAF及停输入后停帧；50次saver→preview交还壁纸且host style/storage保值；6类Canvas/rAF/MQL故障fail-open；8K视口下三种break style的双RGBA backing-store几何预算各7372800 bytes与750ms独立期限；late-fetch abort不再分配Blob或play、当前Blob URL恰好revoke一次。这些是VM与API调用断言；7372800 bytes为尺寸×RGBA的预算，不是实测进程RAM/GPU。该closure仅支持REQ-OWNER-01、REQ-FSM-01/03/04的相关子路径，Desktop视觉/最小化/睡眠唤醒仍not-run。

### 8.2 Suite预览fallback持久诊断：实际RED后的限定回归

此前source-observed的Suite fallback持久诊断缺口已有实际RED→修复回归：[回退守卫](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:287>)现为`if (!ephemeral) diag(...)`，仅抑制临时预览走Suite→clip回退时的这条持久诊断。[真实隔离Host回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs:78>)在apply完成后读取diag原始字节，POST缺失Suite模板的预览，断言ephemeral=true、clip回退及act1-not-found，随后比较diag字节不变与config digest不变。父侧回传新用例实际RED后修复，邻近Studio routes组合共38 tests＝37 pass、0 fail、1 skip、exit0；本次仅核读源码/断言与文件SHA，未重跑。其他apply/runtime诊断不在此覆盖，仍保留其持久日志行为；此结果不证明preview全局零I/O，也不关闭完整持久写入隔离验收。命令、skip与身份详情集中于[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。

父侧补链的实际命令与结果如下；cwd均为`F:/dsh插件工作区/_work/nexus-550c-20261203`。

| 阶段 | 实际命令 | 父侧回传结果 |
| --- | --- | --- |
| 新回归原RED | `node --test --test-name-pattern="ephemeral Suite fallback" test/studio-host.test.mjs` | exit1；1 test、0 pass、1 fail；412.0044ms；diag由421增至512 bytes |
| 修后邻近Studio组合 | `node --test test/studio-host.test.mjs test/studio-assets-host.test.mjs test/550c-routes.test.mjs` | exit0；38 tests、37 pass、0 fail、1 skip；1225.0723ms |

skip原因为`Windows file symlink privilege not available`；目录junction正例已跑。总38已经包含该新回归，37 pass与1 skip分别记账，不加成第二批结果。上述两次执行的原始输出工件SHA仍未交接，命令/数字来自父侧；PM未重跑。其他apply/runtime诊断、其余零I/O合同和E4/E5仍不在该限定回归覆盖内。

#### 8.2.1 最新preview独审：限定pass及原守卫mutation负对照

父侧随后转交独立reviewer的新鲜结果，本次PM不重跑，分列以下批次，不计入新的433批:

| 独审批次 | 父侧转交的独立reviewer结果 | 裁定边界 |
| --- | --- | --- |
| studio-host+routes组合 | exit0；17/17；1184.0936ms | 新鲜定向服务/路由回归；原命令未逐字交接 |
| 树外原review fixture | exit0；8/8；465.2471ms | 真实isolated Host，六种失败/回退输入加非ephemeral阳性；含父测试层计数 |
| 内存移除`if (!ephemeral)`再重放原产品测试 | 10 tests、9 pass、唯一预期1 RED；1110.5929ms | negative control检测到原缺陷；该批为预期失败，不记GREEN |

[原review fixture](<F:/dsh插件工作区/.nexus-preview-diag-review-66325632.mjs:29>)已OPS全文实读：4613 bytes、80行、SHA 6a16f2fbce91ebeaef9d1338efca481bb2e52fc902580aacaf708f1912a357af。六种输入为malformed JSON、显式null、未知engine、browser-only settings、缺失act1、缺失act2，逐次比较diag原始字节、config原始字节与digest；非ephemeral `plan.json`阳性只追加恰好1条Suite fallback诊断且保持旧日志前缀。mutation用加载钩子在内存替换唯一守卫并导入未改动的产品测试，产品文件未改。上述8是含父测试的Node计数，不杜撰8个独立业务输入。

本轮OPS重新stat确认[Host源](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:287>)仍为SHA 2eb49da1f4eff98b2d17642f5ed696cd3b96d1a1aa63b13718d4066de582786a，[原回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs:78>)仍为SHA ec83770625fbc21aa9db4529fdeb2d557f64778b239700c77212841e9501bed5。新鲜执行数字/时长来自父侧转交，独审原命令与原始输出工件SHA尚未逐字补链；本次实读fixture及源身份不冒充复跑。限定pass仍只证明上述HTTP输入与Suite fallback诊断边界，其他apply/runtime诊断、全局零I/O、native、性能、回滚未扩大覆盖。

### 8.3 本轮实读文件身份

下表SHA只证明本次所读文件，非冻结候选包或完整运行工件。ambient源、saver永久回归及原reviewer fixture的SHA与父侧给出的closure身份一致；其余为当前工作树静态身份，仍需整合者绑定实际运行输出。

| 文件与用途 | 本轮OPS SHA-256 |
| --- | --- |
| [ambient裁剪源](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js:236>) | bf13c620ffd2205354891cc70b0b2491b2c62546545977a8f1c678deea4a45f8 |
| [捕获/wake与owner源](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:496>) | e8a98689446311f5e658964d1c5586c726522dfae05e4a13c20df5e6f86821fb |
| [ambient回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/ambient-runtime.test.mjs:72>) | f9a1876f437ec9435fa33c70638855d923a2c19b3867c3e8c15dc70da1ea41d4 |
| [退出与三crop永久回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/saver-exit-runtime.test.mjs:243>) | 20c49b30dbc1a8ce8f9944d9365b79d2e5cd142ffd326aeff9f64f78d45f352b |
| [session相邻回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs:1>) | b7902c343c9b19420a45b9bd28193f74e2958b1d1a6b36fa1e424c86186c76dd |
| [preview相邻回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-preview.test.mjs:1>) | 2e27538f941419326dd82f957c957e4726281721100dd5e339f47ba621d15759 |
| [reviewer原fixture，272行](<F:/dsh插件工作区/.nexus-ambient-review-66325632.mjs:140>) | 5526b5772237a6dffff96e1e785562c903cfcc179a0ba052138179e8f4117bd8 |
| [Host预览诊断守卫](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:287>) | 2eb49da1f4eff98b2d17642f5ed696cd3b96d1a1aa63b13718d4066de582786a |
| [Host预览诊断字节回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs:78>) | ec83770625fbc21aa9db4529fdeb2d557f64778b239700c77212841e9501bed5 |

### 8.4 首次统一构建/全量回归：保留失败快照

父侧交接`npm test`的构建阶段成功：engine 306597 bytes、13 parts、86 pristine；runtime 87401 bytes，超过65536软预算有warning，仍在98304硬限内。这些构建数字为父侧回传，未从测试输出冒充构建日志。

[首次全量测试日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-initial.log:442>)由PM局部实读并OPS stat：43954 bytes、551行、SHA dd821f95a51168b96a53b8aeabae9719943f10d5bfac28ccd22f1a46ea83152d。原输出为433 tests、431 pass、1 fail、1 skip、35147.3247ms；该批全量结果为失败快照，不是GREEN，交接未给该次进程exit值。

该批唯一失败的[旧runtime断言输出](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-initial.log:537>)要求session已播后`__BOOT_NEXUS__`为undefined，日志实际仍有owner且`skipped=played-session`。父侧在该批交接时解释旧断言与已批准Q-STATE-03“只跳Boot、保留resident owner”冲突，并计划校正合同断言而非删除测试。后续修后全量GREEN单列于8.5，首次失败快照保留；定向59/23/38不替代全量输出。

### 8.5 后续统一自动化GREEN（保留8.4首次失败）

父侧随后fresh执行`npm test`，cwd为`F:/dsh插件工作区/_work/nexus-550c-20261203`，回传exit0、433 tests、432 pass、0 fail、1 skip、35018.2263ms；stdout/stderr均未截断、stderr空为父侧执行通道回传。PM未重跑，已对[最终测试输出](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1.log:453>)作有界实读并OPS stat，确认41509 bytes、461行、SHA 8305e4b902ce63fc49ebedf79b308f4f9904df204eeb4ede1dcfedbdba6f9e8f及上述计数。skip仍为[Windows file symlink privilege not available](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1.log:92>)。本批433已含相关定向用例，不与59/23/38相加。

[修后runtime合同断言](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/runtime.test.mjs:85>)保留原测试并加强：session已播仍保留唯一resident owner且无root/lock/timer；preview替换时旧owner disposed；preview完成释放自身并恢复saved resident；旧preview的迟到dispose不移除新resident；再次preview后dispose全清。当前该文件394行、SHA 40d614300a0d0933c4dc8b70c41c1336f5668321381b839cbdb38ddbb9592c72。父侧另回传相关定向41/41；该定向命令/独立原始输出尚未单独交接，仅作parent-reported，不替代已绑定的全量输出。

构建数字仍为父侧回传：engine 306597 bytes/13 parts/86 pristine；runtime 87401 bytes，65536软预算warning保留、未超过98304硬限。体积预算结果不证明性能优化；正式GUI/native、真实解码/声卡、三臂性能、备份完整性与双轨回滚仍not-run。8.4失败工件保留原SHA，8.5为后续独立执行批次，不抹除RED历史或合并REQ原生签字。

本节文档校验只检查Markdown、链接与写后回读，不计入上述59、23或38个产品测试数。真实browser用户存储备份、8份TGZ/两link缺口、完整隔离Desktop、性能三臂、正式安装与双轨回滚仍按既有门禁单列。

## 9. 66325632逐根因candidate closure（保留此前RED/open时点）

本节是父侧2026-12-06转交的独立reviewer候选复审增量。第2/3/7节中的confirmed、open、pending、not-run及第8节旧批次原文保持历史身份；当前只把下列13个原根因记为candidate closed，不是fixed COMMIT、不自动关闭44个REQ，也不是候选整体验收。本单元只做OPS读取、文档追加及格式/链接/SHA核验；未重跑产品测试或build。

### 9.1 五个fresh独审批次：不合计为整包

| 批次 | 已核入口 | 实际证据环境/筛选 | 原reviewer回传结果 |
| --- | --- | --- | --- |
| C-SOURCE | [source playback-session](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs:96>)；[source playback-preview](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-preview.test.mjs:122>) | source/VM，两个文件均source:true | 21/21；110.628ms |
| C-CONFIG | [Task1原review fixture](<F:/dsh插件工作区/.nexus-task1-review-66325632.mjs:36>) | workspace原fixture，配置内存fs及隔离真实服务 | 30/30；557.885ms |
| C-ASSET | [Task4原review fixture](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs:108>) | workspace原fixture，最终发布/恢复及隔离Host | 22/22；847.7887ms |
| C-SUITE | [真实playCue原review fixture](<F:/dsh插件工作区/.nexus-audio-review-66325632.mjs:56>) | 只执行^Suite匹配；不扩展为audio fixture全项 | 10/10；113.7119ms |
| C-AMBIENT | [ambient原review fixture](<F:/dsh插件工作区/.nexus-ambient-review-66325632.mjs:140>) | source/VM/Canvas API，非GPU像素 | 23/23；209.6199ms |

五批均exit0、0 fail、0 skip、stderr空；数值由原reviewer经父侧转交。本轮核读了fixture与source:true调用，未代跑。workspace fixture工作目录为F:/dsh插件工作区，两个source测试属于候选项目test目录；完整原始启动argv、逐批stdout原件及输出SHA未随本次交接提供，不从文件名补造。已核文件SHA只是代码/fixture身份，不冒充执行输出SHA。

### 9.2 13项逐根因追溯

| finding | 当前工程候选裁定 | fresh证据批次 | 详细边界 |
| --- | --- | --- | --- |
| Q-STATE-01 | candidate closed | C-SOURCE | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-STATE-02 | candidate closed（原P1） | C-SOURCE | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-STATE-03 | candidate closed | C-SOURCE | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-DATA-01 | candidate closed（原P1） | C-CONFIG | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-DATA-02 | candidate closed | C-CONFIG | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-CAS-01 | candidate closed | C-CONFIG | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-PREVIEW-01 | candidate closed（原P1） | C-SOURCE | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-PREVIEW-02 | candidate closed | C-CONFIG/C-ASSET | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-MEDIA-CAS-01 | candidate closed | C-ASSET | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-SEED-CAS-01 | candidate closed | C-ASSET | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-GENERATION-RECOVERY-01 | candidate closed | C-CONFIG/C-ASSET | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-AUDIO-FX-01 | candidate closed | C-SUITE | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |
| Q-AMBIENT-CROP-01 | candidate closed | C-AMBIENT | [逐根因closure及残余](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>) |

STATE02三条原退出路径均释放层与锁；DATA01坏文件备份失败时重复3次save423、零write与迁移；PREVIEW01旧fetch先返回不抢owner，均已有source:true原触发。CAS/seed/media仅闭合最终发布窗口及未决代阻用，不扩大为oldFD、kill、断电或任意写者线性化。Suite仅真实playCue四个原RED组合，crop仅三个几何rect及attached后dispose，无GPU、真实音画证明。

### 9.3 本轮OPS核对身份（SHA256）

父侧转交原reviewer前后主SHA稳定；以下为本文追加前另行OPS核对的磁盘身份。Task4等fixture的最新SHA与第7节历史快照分别保留，不把旧SHA误称本轮身份。这些逐文件身份不构成整包冻结或已加载身份。

| 文件 | SHA256 |
| --- | --- |
| [src/host/config.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js>) | 8045452bd364c97e5271edd76e01e7e54da839aec1a0644e71e3f8320cd87c8a |
| [src/index.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js>) | 2eb49da1f4eff98b2d17642f5ed696cd3b96d1a1aa63b13718d4066de582786a |
| [src/host/asset-repository.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/asset-repository.js>) | 70ec09d795c281a5aed9dad082f064afb51bc724fd1eaa05916897da63de6bf2 |
| [src/runtime/50-boot.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js>) | e8a98689446311f5e658964d1c5586c726522dfae05e4a13c20df5e6f86821fb |
| [src/runtime/39-ambient.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js>) | bf13c620ffd2205354891cc70b0b2491b2c62546545977a8f1c678deea4a45f8 |
| [src/host/seed.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/seed.js>) | 4de37fdbae4ec941bccfabaff557a66ecb8cf27a62c9db822b556bd856873235 |
| [src/host/generation-publication.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js>) | 438e92251b75dcd60b1c63d2399d3252331511e864ab7743d3489e8f40c7e93c |
| [src/host/suite.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite.js>) | 08786a07db491ac80836b90b6e41a4f2410b6f6f1fff6f6b36ce2599328f77d7 |
| [test/playback-session.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs>) | b7902c343c9b19420a45b9bd28193f74e2958b1d1a6b36fa1e424c86186c76dd |
| [test/playback-preview.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-preview.test.mjs>) | 2e27538f941419326dd82f957c957e4726281721100dd5e339f47ba621d15759 |
| [.nexus-task1-review-66325632.mjs](<F:/dsh插件工作区/.nexus-task1-review-66325632.mjs>) | 62c4912dcdff724193e5edf08a93309498f4af2a36d7e38f88ef114afb1f7d7c |
| [.nexus-task4-review-66325632.mjs](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs>) | 7452560c6d2439bfd94f2c73091c0fa609beda78fd680f845ead2e20bcb781c0 |
| [.nexus-audio-review-66325632.mjs](<F:/dsh插件工作区/.nexus-audio-review-66325632.mjs>) | 34f06917e006f1f36fe9694597cad752092381e6fb558fbce0d9941ba37304c6 |
| [.nexus-ambient-review-66325632.mjs](<F:/dsh插件工作区/.nexus-ambient-review-66325632.mjs>) | 5526b5772237a6dffff96e1e785562c903cfcc179a0ba052138179e8f4117bd8 |

## 10. 音乐限定复审、confirmed残余与最新454批次

### 10.1 音乐原触发限定closure及保留的P2

bc3f独审由父侧转交：fresh 53/53（43 music+10 settings）、exit0、238.34ms。纯内存原样adapter的33场景用时17ms：30个兼容/原触发正向0断言失败，另3个是残余窗口的实证负对照，不计为33项修复通过。期限12场景为4位置×7999/8000/8001ms；data.setItem不派timer时7999成功、8000/8001拒绝并还原，逻辑deadline不保证同步调用可抢占或整段墙钟≤8秒。原A.data写入注入B完整raw元数据等6位置已观察冲突并保护赢家，限原根因candidate closure，不并入前述13项。

**Q-MUSIC-CAS-RESIDUAL-01 / P2 / VERDICT=confirmed / STATUS=open**：最后verify的第4次data get afterGet插B后A覆盖B.index，补偿后B.index=null/B.data仍在；回滚ownership getter捕获A后插external-after-compare仍删除外部current；同字节ABA仍可能被补偿删除data。实际触发与边界见[残余finding](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/SECURITY_REVIEW.md>)。[源码217–218边界声明](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:217>)不是修复；“任意跨tab交错不丢库”、全部音乐P2或全产品closed仍无此结论。

| 音乐证据身份 | SHA256 |
| --- | --- |
| [550c-adapter.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:32>) | 9c02f4c2d59dd68bee3aae2747dcfcc0da78b7f872094542df5cac1c09b2c5bf |
| [550c-music-cancel.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-music-cancel.test.mjs>) | dccfef7adc37a719496bd678b101a028de65df22943d056d0c2ccbaa799c6fde |
| [550c-settings.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-settings.test.mjs>) | 8768b0271753d2962b0c488105005e910c920a0eff3892ba4a9b109031873735 |

以上为父侧转交bc3f的执行结果加本文OPS源码核对，非本文独立重放；完整独审启动argv/执行输出SHA未提供，不另行猜填。

### 10.2 后续整包自动化：454，不覆盖433或初始RED

父侧在上述music 9c02f4c2候选上另执行fresh `npm test`，已collect job bash-aa940075dff1434a，exit0：454 tests＝453 pass、0 fail、1 skip、34690.669ms。本文已OPS核对[final日志首部](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-final.log:2>)与[汇总](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-final.log:474>)：43461 bytes、481行、SHA 802a514a6b20695f73bb3f826b13813822ac1cb5ed9f0268240a72f44fcd4aca；[唯一skip](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-final.log:113>)仍为Windows file symlink privilege not available。

该日志记录engine 307966 bytes/13 parts/86 verifiedFiles；runtime 87401 bytes，65536软预算warning保留，98304硬限内。此处只核对日志，不把体积当性能或由五个fresh独审批次推导整包结果。父侧将final日志显式纳入Git保留，最终是否已收录须以交付Git清单为准；本文未做Git写入。旧433日志及初始RED工件原身份和结果继续保留。

### 10.3 发布门禁与本单元检查

native、三臂性能、正式安装、真实browser存储备份/恢复、完整隔离Desktop与双轨回滚继续open/not-run。已核备份仍为6/14 TGZ（282679486 bytes），8份缺失（13529621 bytes）、两link目标及离线完整重放缺口未由本轮关闭；本单元未重扫或重做备份。保持rc工程候选、不安装。

本单元仅授权SECURITY_REVIEW、TEST_MATRIX、NEXUS_STUDIO_PROGRESS三份文档追加。写后调用md-format-fixer，执行三份全文回读、Markdown/本地链接/行锚点/SHA核验，并验证各旧文件前缀逐字节保留；这些文档检查不并入21/30/22/10/23、53、33或454的测试计数。

## 11. 0.9.0-rc.2 候选增量（2026-12-06）

本节记录当前候选的主会话交接结果；不改写第2–10节内RC1历史批次、包外收据、FINAL_DELIVERY或原回归日志。计数与构建结果尚未与RC2包SHA绑定。

### 11.1 全量自动化与构建（主会话回传）

| 项目 | 结果 | 证据范围与限制 |
| --- | --- | --- |
| fresh npm test | exit 0；515 tests＝514 pass／0 fail／1 skip；36508.3541 ms | 主会话回传；本次交接未附完整日志、skip原因或输出SHA |
| engine构建 | 327059 B／13 parts／86 verifiedFiles | 主会话回传；构建清单，不是性能证据 |
| runtime构建 | 87401 B；软预算65536 B warning；硬预算98304 B内 | 主会话回传；warning保留，不解释为性能通过 |
| 首个RC2 tarball（历史尝试） | `C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.9.0-rc.2.tgz`；271696932 B；SHA-256 `a959b994154a54989274b760f7f108ee792ec0f38704cf5b53a1712a1b24355c`；npm shasum `3d36e606ca192325b028ed11be1121bbe5dabb87` | 文档修改前生成的包快照；不代表当前文档对应的最终包 |
| `npm run test:package` | exit 0；6/6 | 主会话回传；未由本次文档维护重跑 |
| 隔离更新与 `verify:installed` | `nexus-090-rehearsal` CLI更新exit 0；verify exit 0；`verificationLayer=installed-package-with-synthetic-Cordis-context`；`browserVerified=false`；13 routes；5 clips／7 savers；550C frame、engine HEAD、UEG HEAD均200；boot 87401 B；dump-config包含 `dsh-boot-nexus` | 合成Cordis package验证；不证明真实Loader、GUI或native |

### 11.2 当前增量finding与队列复核

- **Q-MUSIC-ROLLBACK-BASE-01**：主会话报告生产修复已进入当前候选工作树。全量自动化结果如上；本次交接未给该finding专属触发复测、源码SHA或包SHA，故不据此扩展为跨标签页原子性结论。此前独立的 **Q-MUSIC-CAS-RESIDUAL-01 / P2 / confirmed / open** 仍保持原裁定。
- **QUEUE-TEST-01**：主会话报告真实浏览器队列测试独立复核 pass。复核覆盖有界 query 轮询，以及 held/pending 状态负对照；交接未给测试计数、完整命令和输出工件SHA，不补造数据，也不提升为完整Desktop验收。

### 11.3 仍待门禁

首次RC2 tarball为文档修改前的历史尝试，见11.1；本轮文档变更后须重新build/pack，并重做package test、隔离CLI安装及verify:installed。最终包digest只记录于包外RC2 receipt。RC2实际Cordis Loader、native/真实GUI、三臂性能、真实浏览器数据备份、完整profile依赖、完整用户态备份与双轨回滚仍为open/not-run；不得以synthetic Cordis验证、515项自动化或队列复核替代。

