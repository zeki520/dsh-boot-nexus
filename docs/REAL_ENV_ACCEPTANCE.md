# Nexus Studio 真实环境验收

更新：2026-12-06。当前结论：完整Desktop音画与正式profile核心验收均为 not-run。浏览器调用返回 WCU_POLICY_DENIED: this address belongs to the DSH host；保留该限制，不切换通道规避。此文定义未来执行顺序与证据，不宣称原生验收通过。

## 1. 环境与当前可签署范围

| 项 | 已知事实 | 证据/状态 |
| --- | --- | --- |
| 源码/安装 | 源码0.9.0-rc.2；正式磁盘安装保持0.8.2；首个RC2包为文档修改前历史尝试，最终文档对应包待重打包 | 首包与隔离合成Cordis验证见第15行及[测试矩阵第11节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>) |
| 宿主/工具链 | DSH0.2.2-rc.1；Node24.22.1；npm11.19.1 | 主会话基线记录；native加载身份not-run |
| 正式GUI | http://127.0.0.1:59632 | WCU_POLICY_DENIED；本任务未操作 |
| 基线单测 | 171/170/0/1、35407.3299ms、exit0 | 0.8.2历史；含symlink权限skip |
| RC2自动化/构建 | fresh npm test：exit 0，515 tests＝514 pass／0 fail／1 skip，36508.3541 ms；engine 327059 B／13 parts／86 verifiedFiles；runtime 87401 B（软预算65536 B warning，硬预算98304 B内） | 主会话回传，见[测试矩阵第11节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)；不等于下列N项通过 |
| QUEUE-TEST-01 | 真实浏览器队列测试独立复核 pass；有界 query 轮询及 held/pending 负对照 | 主会话回传；不替代完整Desktop/native验收 |
| 首包与隔离package验证 | 首个RC2包（文档修改前历史尝试）：`C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.9.0-rc.2.tgz`，271696932 B；SHA-256 `a959b994154a54989274b760f7f108ee792ec0f38704cf5b53a1712a1b24355c`；npm shasum `3d36e606ca192325b028ed11be1121bbe5dabb87`；`npm run test:package` exit 0（6/6）；隔离 CLI update与`verify:installed`均exit 0 | `verificationLayer=installed-package-with-synthetic-Cordis-context`；`browserVerified=false`；13 routes、5 clips／7 savers；550C frame／engine HEAD／UEG HEAD均200；boot 87401 B；dump-config含`dsh-boot-nexus`。非真实Loader/GUI/native；文档修改后的最终包待重打包和复验 |
| React/Edge | 基线22项；Studio、codec、music新fixture另列 | [测试矩阵](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)；MemoryHost不是完整Desktop |
| 真服务组合 | 已有实际rc.1 Cordis/WebServer/Connection隔离脚本证据；RC2安装验证使用synthetic Cordis context，RC2真实Cordis Loader仍not-run | 旧证据排除完整shell/preload，不能签冷启/声音/DPI；synthetic验证不替代Loader |
| 浏览器私有数据 | 真实曲库/照片/QR尚未导出 | 正式用户态回滚open |

方法来源：[真实服务组合边界](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/verify-host-550c.mjs#L341>)、[UI浏览器入口](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/verify-unified-card.mjs#L545>)、[配置兼容与保存合同](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)。

## 2. 原生验收先于正式切换

1. 锁定候选包、tarball SHA、源快照与构建meta；采集各profile实际插件入口与版本，排除旧内存模块。
2. 用独立DSH_HOME与完整Desktop shell/profile建立候选；仅克隆所需Nexus数据/合成身份媒体，先核对所有插件路径和副作用。旧desktop配置中的绝对路径、自动消息、外部服务或共享存储不能原样误连。
3. 通过宿主支持的正常原生窗口执行验收。工具权限缺失、无可见目标窗口或页面被拦截时记not-run；保持当前正式59632不被替身服务器或不相干窗口代替。
4. 在完整隔离Desktop完成下列N用例、性能和0.8.2回滚演练。web shell与native shell分别注明；仅web成功不给native titlebar/DPI/OS声音签字。
5. 补齐真实用户数据的浏览器前缀键与覆盖路径备份，通过其他插件文件/解析图差异门禁后，才进入正式profile候选安装。
6. 正常完整重启正式实例，证明实际加载候选身份；再做正式数据保留与核心用例复验，结果独立于隔离结果。

本机2026-12-05只读CLI help已确认：dsh通过DSH_HOME/profiles选择profile，plugin参数原样转交pnpm，web支持--no-open/--port。新开web仅是web测试，不等于完整nativeDesktop；不借此规避既有WCU限制。最小命令与路径准备见[隔离升级回滚](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md>)。

## 3. 逐项原生用例

每项填写run-ID、UTC+本地时间、候选SHA、profile/home/origin、host/OS/Node/浏览器、输入夹具ID、事件日志、截图或音视频（本地）、结果、证据路径与操作者。声音需真实输出确认；Audio.play调用和波形文件存在不作为听感证据。

| Case / 关联REQ | 操作与可观察通过标准 | 当前隔离native / 正式结果 |
| --- | --- | --- |
| N01 / BASE,PKG | 完整冷启/重启，记录实际入口/版本/加载SHA与主界面可交互；无重复卡/注入/错误 | not-run / not-run |
| N02 / ENG01 | Animation固定素材完整播放、skip、异常，保持原表现，结束无黑层/音频 | not-run / not-run |
| N03 / ENG02 | Suite各原幕次/模板与custom同ID模板实际播放；顺序/资源正确 | not-run / not-run |
| N04 / ENG03,ID01 | 550C原生模式/方案/UEG自然完成、Enter/Esc；本地身份photo/QR一致 | not-run / not-run |
| N05 / ENG04 | fixed/random/random-all和真实启用池；全禁用/空池恢复可交互 | not-run / not-run |
| N06 / PREV,OWNER | 未保存草稿与disabled显式预览、rapid重复/切换/取消/异常；旧owner不复活 | not-run / not-run |
| N07 / AUDIO | 每引擎音源、master/per-type/mute、试听stop、fade/crossfade/duck/loop；无结束后残声 | not-run / not-run |
| N08 / AUDIO03 | 同名曲目导入/选择/rename/删除确认、duration/capacity/限额错误；重启ID与音频保留 | not-run / not-run |
| N09 / ASSET | library搜索/筛选/排序/grid-list/批量启用/import/rescan/预览，真实元数据/路径与错误 | not-run / not-run |
| N10 / ASSET04 | 实际4K/AV1 load/decode/首帧，支持/不支持按真实结果显示，不按扩展名猜 | not-run / not-run |
| N11 / FSM02,SERVICE | 用户活动后重置idle；屏保触发/唤醒、空池/error退出无锁；壁纸/指针实际生效 | not-run / not-run |
| N12 / CONF,UI04 | 保存→reload→重启、保存中再编辑、host失败/409；草稿/旧数据/状态正确 | not-run / not-run |
| N13 / CONF06 | 导入导出/reset/undo/reload按冻结合同，私有身份媒体不进入JSON导出 | not-run / not-run |
| N14 / UI01,UI03 | 八区、总览捷径与所有控件真实接线；单一入口/全宽/持久toolbar | not-run / not-run |
| N15 / UI05 | Tab/方向/Home/End/手动激活、错误焦点、预览焦点恢复、live状态/reduced-motion | not-run / not-run |
| N16 / UI02,UI06 | 目标分辨率、Windows缩放、窄卡、明暗主题/高亮壁纸；局部opaque无CSS污染 | not-run / not-run |
| N17 / FSM04 | blur/focus/最小化/隐藏/睡眠/唤醒，不锁焦点、不重放失效任务、不残留媒体 | not-run / not-run |
| N18 / FSM01,HOST | 关闭/禁用→完整重启→再启用、reload/HMR、卸载重入，两类注入顺序唯一owner | not-run / not-run |
| N19 / PERF | idle/first-frame/settings/library/dispose与多预览增长；CPU/GPU/RAM原始样本 | not-run / not-run |
| N20 / ROLL | 082克隆→候选→082全态回退；版本/数据/其他插件逐项对照 | not-run / not-run |
| N21 / BOUND,SEC | 无非预期外联/上传/管理员提升/全局污染，诊断不输出私有数据；边界复审齐 | not-run / not-run |

## 4. 显示矩阵的有限执行顺序

先覆盖1280x720@100%、1920x1080@125%、2560x1440@150%、3840x2160@200%，再在实际宿主容器独立测320/480/640px。明暗主题、高亮壁纸与200%键盘焦点作为压力组合。该组合覆盖各维度，不宣称完整笛卡尔积已测试；发现布局问题后扩展相邻组合。

CSS viewport、devicePixelRatio与Windows设置缩放分别记录。Playwright deviceScaleFactor仅证明浏览器模拟，不代表Windows nativeDPI。鼠标、焦点、窗口操作仅在已识别且工具允许的目标执行。

## 5. 正式准入与待验清单

- 自动、包、配置兼容、单owner/FSM与独立复审同候选通过，全部P0/P1关闭。
- 隔离完整Desktop关键音画与数据回滚已实际通过；任何手工项/原生项缺证据就保留pending/not-run并保持候选版本状态。
- 浏览器原私有键备份、真实覆盖路径/模板、安装依赖快照及其他插件对照齐备。
- 正式安装/重启由主会话唯一执行，核验加载身份；不得把本地文件版本或fixture成功替代运行态证据。
- 最终交付记录实际环境限制、open finding、包SHA与回滚入口。当前全部N项仍待执行。

## 6. Phase0续查对原生准备的影响

默认路径已由正式profile磁盘条目与持久0.8.2 apply日志交叉核对，额外进程环境/启动overlay仍未签署。原Suite JSON及custom-mw4issgp完整目录已在原baseline新增快照且3文件SHA一致，适用于N03/N20后续克隆夹具，不等于已播放。具体源、目录结构与manifest资源见[配置续查第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)。

隔离完整Desktop启动前，先完成[14个TGZ与2个link位置链](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md>)的待补项，不能把复制manifest/lock当完整隔离。两link安装入口PATH_RESTRICTED/no-follow缺口保留，不切换通道跟链；原baseline Cordis覆盖不被live版本覆盖。正式59632仍未操作；本轮仅读取宿主进程名字/路径/父PID及是否带profile标记（命令exit0，无声音/窗口/加载SHA证据），不计任何N用例通过。
