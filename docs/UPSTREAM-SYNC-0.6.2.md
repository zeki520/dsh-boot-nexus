# Nexus 0.6.2 上游同步与桌面安装报告

日期：2026-11-30（Asia/Shanghai）。当前状态：已按用户后续决定完成备份并安装 desktop 0.6.2，安装命令 exit 0，磁盘版本与最终包哈希核对一致。整机重启后运行版本已切到 0.6.2（诊断日志 `apply dsh-boot-nexus@0.6.2`，2026-11-30T14:36:13Z；客户端 `planVersion 0.6.2`、`apiState playing`）。浏览器交互与真实桌面冷启动的人工目测仍待进行；此前已通过 76 项测试、独立真实宿主 HTTP 集成及回滚往返演练。

## 范围与基线

- 开发仓库：[dsh-boot-nexus](<F:/dsh插件工作区/dsh-boot-nexus>)；比较基线为 main / v0.6.1，提交 `f3f06dc18ee728e1ca6ca7b8514c27078ae53306`。改动保存在工作树，没有 commit、tag、push 或发布。
- 真实桌面安装清单：[package.json](<C:/Users/97292/.dsh/profiles/desktop/node_modules/dsh-boot-nexus/package.json>)，当前磁盘版本为 0.6.2，运行中进程已加载 0.6.2（apply 日志 2026-11-30T14:36:13.342Z）；DSH CLI 自报 0.2.2-rc.1，Node v24.22.1、npm 11.19.1。
- Suite 对照：[v2.16.17](https://github.com/LeeRolling/dsh-boot-suite/releases/tag/v2.16.17)，tag commit `ca350b08758ed54d46db60bdb17c515f7d8b42b9`；main 快照 `429afec812cedb6ae087e451627d1272e9a99acf`。Nexus vendored 声明为 2.16.11，但本地 splash blob 与同版本上游不同，故采用局部回移。
- Animation 对照：[main 6c2ef4b1](https://github.com/lxj5820/dsh-boot-animation/commit/6c2ef4b1d5ca4b791323d247fea5b7f6e272cc71)。Nexus 的精确 Animation 导入祖先尚未证实，功能对照不当作共同祖先证明。
- 保留 Nexus 的单 overlay / FSM / clock、品牌、Nexus 设置卡、媒体池、模板、语音、身份字段和 schema 2。源码回移之后，先完成独立 profile 安装与回滚，再按用户后续决定更新 desktop 的 Nexus 依赖及 lockfile。用户配置、媒体、模板和 Cordis 配置共 18 项与切换前备份逐字节一致；DSH 主程序和上游仓库代码保持原样。

## 实际回移

| 类别 | 改动 | Nexus 位置 | 结果与限制 |
|---|---|---|---|
| 必须 | 黑幕层退出鼠标命中 | [splash.css](<F:/dsh插件工作区/dsh-boot-nexus/assets/suite/lib/splash.css>) | .dsu-black 仅增加 pointer-events:none；真实覆盖命中仍待浏览器验证 |
| 必须 | Enter / 空格 / Spacebar 确认使用捕获阶段 | [splash.js](<F:/dsh插件工作区/dsh-boot-nexus/assets/suite/lib/splash.js>) | waitAction 添加与移除监听均为 capture=true；回归和清理探针通过，真实传播仍待验收 |
| 推荐并适配 | 正在生成 Turn 时延后进入屏保 | [50-boot.js](<F:/dsh插件工作区/dsh-boot-nexus/src/runtime/50-boot.js>) | idle 回调临门查询 [data-chat-running]:not([data-holding])；命中时重设既有 idle，异常查询 fail open。与上游选择器一致，实际宿主标记语义尚待确认 |
| 必须 | 消除版本号漂移 | [共享常量](<F:/dsh插件工作区/dsh-boot-nexus/src/shared/constants.js>)、[运行时常量](<F:/dsh插件工作区/dsh-boot-nexus/src/runtime/00-constants.js>) | 包、Host plan、浏览器 API、生成 banner/meta 一致为 0.6.2；测试真实消费者 |

### 其他上游项目的处理

| 上游能力 / commit | 分类 | Nexus 证据、理由与剩余边界 |
|---|---|---|
| Suite v2.16.12 硬止损 / 交互 1b6d22ff8ccf2ac270bf1761b1dd97dbc63d4afd | 交互已回移；止损职责已等价 | [FSM](<F:/dsh插件工作区/dsh-boot-nexus/src/runtime/10-fsm.js>)有 4s arm、4s handoff、30s hardCap；[启动编排](<F:/dsh插件工作区/dsh-boot-nexus/src/runtime/50-boot.js>)使用 8s arm、plan.boot.maxMs 或 30000 和 250ms clock tick；Suite 选择将 maxMs 至少抬到 180000。与上游至少 120s 的脚本 watchdog 实现不同，不能概括成所有路径时限更短；仅在 clock tick 正常执行时承担止损职责，真实故障场景仍待验收 |
| Suite 空模板回落 1b6d22f | 已等价 | [Suite 计划](<F:/dsh插件工作区/dsh-boot-nexus/src/host/suite.js>)缺模板选择 archive-warm；[splash 引擎](<F:/dsh插件工作区/dsh-boot-nexus/assets/suite/lib/splash.js>)空 steps 补内置步骤 |
| Suite 图片尺寸 / 模板主题 | 已有行为，有边界 | splash 为 1280×720 逻辑画布，按视窗最小比例缩放；timeline 图片 contain / center。模板 dark 只在用户未改默认主题时启用；目标范围未识别新的 splash 尺寸差异。1b6d22f 的主题跟随位于独立 chat-wallpaper client，不等同于 splash 或 Nexus 设置卡配色 |
| Suite route-auth 3d180b98a8c83028feaa6619b4a47cc78396bf6e | 面向 0.2.3+ 的必要适配，当前暂缓 | 上游侦测 connection.admit，逐路由标注 required / anonymous，token iframe 允许 anonymous。[Nexus routes](<F:/dsh插件工作区/dsh-boot-nexus/src/host/routes.js>)仍依赖 requestRejection，缺失即 403，register 未设置 auth；[清单](<F:/dsh插件工作区/dsh-boot-nexus/package.json>)未声明 engines.dsh，支持范围尚未定案。候选不声明支持 0.2.3+；应保留 token 例外并在对应宿主另验 |
| Suite main 挂载前缀 e3fb4b6600cf4089643e9307aa2c8f4757637ce7，PR #12 merge e083f2ab6883fb700ce80e674f445dabbb27d46d | 推荐适配，暂缓 | v2.16.17 tag 不含此后修复。[Nexus client](<F:/dsh插件工作区/dsh-boot-nexus/src/client/index.js>)的 API 与 icon 为 root-absolute；Suite token 路由和内部 URL 重写解决资源隔离，不等于反代挂载前缀。若支持嵌套反代，需要统一 API / icon / Suite mountPrefix 并保留 token base，增加嵌套挂载验证 |
| Suite wallpaper DOM 性能与 OS 主题跟随，v2.16.16 f2ef585fab5b5165fa1a9e1fe4b09ab063a57c99 | 暂缓，当前无对应热路径证据 | 上游缓存 sidebar / header、3s miss cooldown、跳过隐藏或启动期扫描等。Nexus client 只有 config / diag / icon 请求；虽保留壁纸配置与迁移，本次静态检查未见对应聊天 DOM observer / 壁纸渲染热路径，不搬运无消费者的优化。性能改动精确单提交归属未确认，无 Nexus 性能回归测量 |
| cross-platform open-path 83645b8aa9e5b9d8f964dc6e29b4c66dc40f8ddd | 暂缓 / 当前动作不适用 | Nexus 未提供 open-dir / browser route；路径显示不等于已实现打开动作。产品加入该动作时再移植 |
| updater DryRun df7cf57c83f913958a996c2c91e80225dca1ffa7；安装 SHA / CSP / trust baec191 | 独立安装流程相关，暂缓 | Nexus 没有 tools/update-apply.ps1，使用 tarball + vendored 资源，不照搬独立 Suite 更新器；宿主 CSP 仍属实际加载验收 |
| Animation Turn guard 6c2ef4b1d5ca4b791323d247fea5b7f6e272cc71 | 推荐并适配，已回移 | Nexus idle 回调使用相同 selector；复用一个 timer 并在 dispose 清理。源码一致性与桩测试不代表真实宿主 holding 定义已确认 |
| Animation 版本常量回退 01dd1ab4bfeb20e49d94f582a9ee9fdd87954c27 | 已处理 | Nexus Host / runtime 两个常量改为 0.6.2，并由真实 plan / 浏览器 API 消费者验证 |
| Animation 独立引导 / 配置面板 | 职责已合并，保留 Nexus | 继续使用单 overlay、FSM、clock、配置和素材池，不恢复两套入口 |

该矩阵由只读迁移代理对真实 Git 快照和 Nexus 源码交叉审查；其未运行测试、安装或真实 GUI。主代理已将 clock 时限的 Suite 特例补入，避免把职责重叠误写成逐路径完全相同。

## 自动验证及证据边界

| 验证 | 结果 | 证据与覆盖 |
|---|---|---|
| 基线全量测试 | 68 通过，0 失败，0 跳过 | 升级前 v0.6.1 |
| 候选 npm test | 76 通过，0 失败，0 跳过 | 2026-11-30 最后一轮全量输出；含 runtime 构建，持续 199.5971 ms |
| 回归红绿 | Suite 四条在旧实现失败、回移后通过 | 捕获阶段三种确认键及黑幕规则；版本/Turn 合计再增加四条 |
| 相关测试独立复核 | 22 / 22 通过 | reviewer 亲自运行 runtime、release-version、suite-interaction 三组；只读复核未确认新增 P0/P1/P2/P3 代码缺陷 |
| 测试表述校准后的重跑 | 22 / 22 通过 | 将“真实目标停止冒泡”“holding 已模拟”等超出桩能力的断言说明收窄；只改测试消息，生产代码与 tarball 不变 |
| 运行时生成一致性 | 58,726 B，版本 0.6.2 | [runtime.meta.json](<F:/dsh插件工作区/dsh-boot-nexus/lib/runtime.meta.json>)；SHA-256 `794bd98f1b2e80bdb8a6dacac976450e9fea24f067a0f5b9586d21971b9fecb3`；独立 reviewer 在内存按构建算法重建，字节与哈希一致 |
| 隔离解包入口 smoke | ok=true，版本 0.6.2 | [result.json](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/result.json>)：5 片头、7 屏保、8 路由、bootBytes 58726；显式隔离 DSH_PROFILE_DIR 与 DSH_HOME，使用假 Cordis context |
| 打包清单 | 245 文件，其中 assets 218 文件 | [pack-final.json](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/pack-final.json>)；没有 test、临时 profile 或 node_modules 混入 |
| 素材保留 | 218 对 218，无增删；216 字节相同 | [asset-compare.json](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/asset-compare.json>)；仅两份 splash 引擎文件变化，品牌/音视频/模板字节保留，不代表已逐项播放 |
| EOL / diff 检查 | 允许既有 CR-at-EOL 后通过 | 仓库原本含 CRLF / mixed 文件；未批量归一化。普通 diff --check 把新增 CR 当 trailing whitespace，按 git -c core.whitespace=cr-at-eol diff --check 核查 |
| Git bundle | 完整历史，verify 通过 | 5 refs，包含基线 main、origin/main、tag 与 HEAD |
| Markdown | 表格与围栏结构检查 | README、CHANGELOG 通过；本报告落盘后检查 |
| 最终包独立真实宿主 | 安装与 HTTP 集成通过 | 真实 DSH 0.2.2-rc.1；首页、配置、Suite、媒体 token / Range、实际客户端入口及应用批次 |
| 独立回滚再升级 | 0.6.2 → 0.6.1 → 0.6.2 通过 | 每次重启核对 health / plan / runtime / 媒体；独立配置 SHA-256 全程一致 |
| 浏览器与真实桌面 | 未通过验收 | HTTP / fake DOM 结果不代表浏览器交互通过 |

最后一次 repack 只更新 README，生产代码与已解包 smoke 的副本一致；通过 OPS revision 核对 runtime 和两份 splash 均逐字节一致。最终 tarball 随后已通过真实 dsh plugin 命令安装到独立 profile 并启动进行 HTTP 验收；仍未进行实际浏览器运行。

### 最终 tarball 的独立真实宿主验收

通过 [安装脚本](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/install-real-profile.sh>)，在独立 DSH_HOME 的 [nexus-candidate profile](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/home/profiles/nexus-candidate>) 从 web 默认 profile 创建环境，实际运行 dsh plugin add --ignore-scripts 安装最终包。宿主自动登记 bundle；lockfile 的 sha512 integrity 与最终 tarball 一致。没有代理或访问桌面 GUI。

- [安装后 HTTP 记录](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/result-installed-host.json>)：首页包含 Nexus runtime / plan，health、plan、boot、config 均为 200；版本 0.6.2，5 片头、7 屏保。缺媒体 token 返回 403，有 token 的 32 B Range 返回 206。
- Suite 配置保存后 schema 仍为 2，未涉及的壁纸字段保持，plan 切为 Suite；frame、bridge、CSS 和 JS 请求成功，内容包含黑幕 pointer-events:none 与对称 capture=true。最后恢复 boot.choice=random。
- 最初猜测 /plugins/dsh-boot-nexus/client.js 得到 404，该路径探测作废。实际 __DSH_BOOT__.entries 和 batches 使用 plugins/?? 合同：Nexus 单入口为 65,098 B，应用批次为 2,641,368 B，均为 200 / text/javascript，包含 Nexus 设置卡与 ModuleLoader 代码。只验证资源交付，未执行浏览器模块。
- [回滚往返记录](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/result-rollback.json>)：停止临时进程后回装原始 0.6.1 包，重启确认 health / plan 均为 0.6.1、boot 58,284 B；再回装最终 0.6.2，重启确认 health / plan 均为 0.6.2、boot 58,726 B。两次安装 exit 0，路由均为 200，媒体 Range 均为 206。
- 独立配置在往返前后 SHA-256 均为 737eed5806ec80afb2354aef1bdb69e614ea4face1c35a7592415d1f381381b4，媒体数量保持 5 / 7。这覆盖临时 profile 的包替换、重启、配置字节保留和 HTTP 服务。

独立 profile 最终恢复为 0.6.2，临时宿主均已停止。以上是实际 DSH 0.2.2-rc.1 的安装与 HTTP 集成；浏览器事件、CSS 命中、媒体解码和真实 desktop 冷启动仍单独验收。

### 独立复核的额外探针

- 连续十个 idle 周期保持 running：query=10、log=10、state=revealed，pending timer 始终为 2；dispose 后为 0，继续推进 20 秒没有查询，根节点移除。
- waitAction 的按钮、交互区点击、释放等待者与 skipped / requireInteraction=false 快速路径，listener=0、waiters=0。
- 内存 mutation 分别把 add 或 remove 的 capture 改回冒泡，现有测试能检出 preventDefault 失效或残留监听。
- fake DOM 没有真实焦点、事件传播或 CSS hit-testing；Turn 的布尔桩也没有真实 holding 属性。测试与上游源码一致性证据止于这些边界。

## 浏览器历史与桌面安装状态

早期真实 GUI 地址为 http://127.0.0.1:51418（当前会话地址为 http://127.0.0.1:50149）。WCU 当时对早期地址返回 WCU_POLICY_DENIED: this address belongs to the DSH host.；web_fetch 也拦截私网地址。本轮没有用桌面、shell 或其他页面通道绕过该结果。

独立候选 fixture 不代理真实宿主。浏览器 lane 返回 BROWSER_LANE_UNAVAILABLE: Microsoft Edge exited during startup (0)；使用独立 profile 的 Edge headless 同样 exit 0、stdout / stderr 为空，没有生成 browser-result。Chrome 的两个标准安装路径不存在。因此没有任何真实浏览器通过记录；根因尚未定位，不据此修改插件代码。临时 fixture 服务已停止。

第三轮续做再次读取浏览器通道，仍为 agent.state=failed、无连接；错误 BROWSER_LANE_UNAVAILABLE / startup / Microsoft Edge exited during startup (0)。同一浏览器执行卡点已跨三轮持续存在，尚未定位根因。独立安装、HTTP 与回滚证据已齐。动态端口启动方式、16 项 fixture 通过条件及真实宿主 / 桌面验收步骤见 [浏览器验收接续](<F:/dsh插件工作区/dsh-boot-nexus/docs/BROWSER-ACCEPTANCE-0.6.2.md>)，当前状态见 [browser-gate-status.json](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/browser-gate-status.json>)。

用户后续明确同意先完成备份与实际安装，并记录待验收项。当前 desktop 安装已经完成，后续即时步骤为完整退出并重开 DSH，观察片头、设置卡、原有素材与声音，并核对实际加载版本为 0.6.2。Turn 标记和浏览器专项用例保留在验收接续文档中。

### 桌面实际安装与保留校验

- 实际 DSH_HOME 为 C:/Users/97292/.dsh。使用 dsh plugin --profile desktop add --ignore-scripts 安装最终 tarball；安装任务 bash-5e4b7b8252b44d60 已收取，exit 0，pnpm 11.28.5 输出 Done in 1m21.3s，lockfile 的 510 entries 检查通过。
- desktop manifest 的依赖对比只有 dsh-boot-nexus 从 0.6.1 本地包改为 0.6.2 本地包，bundle 列表一致；lockfile 的包版本及 sha512 integrity 与最终包一致。磁盘 package / runtime meta 均为 0.6.2，runtime 为 58,726 B，SHA-256 与前述构建值一致。
- [切换前备份](<C:/Users/97292/.dsh/nexus-before-062-20261130-2122>)包含 manifest、lockfile、Cordis 配置、Nexus 配置、12 段媒体、播种标记和自定义模板。对仍应保持的 18 个文件逐一比较 SHA-256，18 / 18 一致，共 214,479,014 B；Nexus 配置 SHA-256 为 fedd3f21676936178af7d862dc2093216dbb8fa290849413a9ce3b188c908a62。
- [安装核验记录](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/result-desktop-install-20261130-2149.json>)保存安装退出码、包哈希、备份核验与待重启状态。该记录写于重启前：当时诊断日志最新 apply 为 2026-11-30T13:10:07.342Z 的 0.6.1。整机重启后 2026-11-30T14:36:13.342Z 起 apply 为 `dsh-boot-nexus@0.6.2`，14:36:16.632Z 客户端上报 `planVersion 0.6.2`、`apiState playing`、`mediaClips 5`、`mediaSavers 7`、8 条路由、`failed false`，运行版本切换已确认。

## 候选产物与校验值

[0.6.2 候选 tarball](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.6.2.tgz>)：263,684,713 字节；npm shasum `d6b9793c3d7437fa1658b1b30d8a06f678b52bda`。

~~~text
SHA-256  576c439b6c3430cda3c538398342f1b509c912e1fb7900ddc3eb7e8d98ff9945
integrity sha512-2P5/HYTGi8Rq5VZqSI2jAHzcax/VZePY5dR3fh04FefqenydLxTUKtPpEij6UZ2JY1jc6qvyQAIfYBPtH8MNIQ==
~~~

此包不含独立同步报告；报告和 CHANGELOG 在源码仓库单独交付，README 保留相对文档链接用于仓库浏览。发布前应决定文档随包策略；本轮没有为此扩大 package files 范围。

## 回滚准备

- [0.6.1 原安装包](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.6.1.tgz>)：263,683,530 字节，SHA-256 `5f9fbc5ebd5a84ca2de30a358f96db086491149afd6309f395785d0ea3b54561`。
- [v0.6.1 Git bundle](<F:/dsh插件工作区/_backup/dsh-boot-nexus-0.6.1-20261130.bundle>)：285,814,522 字节，SHA-256 `779458ae779a340730db75fa8fa2004bfb3f9c85b536e66d759b7b934dd95d32`；本轮重新 git bundle verify 通过，记录完整历史。
- [桌面切换前备份](<C:/Users/97292/.dsh/nexus-before-062-20261130-2122>)已创建并核验，含原始 desktop manifest / lock / Cordis patch、Nexus 配置、媒体和模板。备份中的 media 位于目录根层，原位置为 DSH_HOME/boot-nexus/media；用户模板仍位于 startup-templates。候选代码不要求 schema 迁移，独立临时 profile 已完成回滚往返。

如重开后出现异常：在 DSH_HOME=C:/Users/97292/.dsh 下通过同一 dsh plugin --profile desktop add --ignore-scripts 路径安装上面的 0.6.1 原包，完全退出并重启 DSH；确认磁盘版本、实际运行版本、冷启动与设置读取。若候选运行产生配置变化，再从切换前备份恢复对应配置。不要同时启用独立 Suite / Animation 旧行以免抢占 overlay。Git bundle 用于另建目录恢复源码，不在有改动的当前仓库执行破坏性 reset。

## 工具与已排除的假证据

- CodeGraph CLI 缺失，未重复调用不可用索引；GitHub MCP 和归档处理 MCP 未发现匹配接口。已用真实 Git 历史、OPS 文件证据及本地测试交叉核验。
- 早期一次 smoke 的空环境变量误载桌面 0.6.1，该结果作废；另一次缺 cosmokit 的隔离失败已补齐依赖并由上述 0.6.2 成功结果替代。
- 两次打包末尾摘要命令发生 Node quoting SyntaxError；打包副作用经 OPS 读取 pack JSON / stat 确认成功，没有把整条 shell exit 1 写成“打包命令通过”。
- 旧的[暂停现场记录](<F:/dsh插件工作区/dsh-boot-nexus/docs/UPSTREAM-SYNC-STATUS-20261130.md>)是历史快照，其候选哈希和失败状态不作为当前结果。

## 追加诊断与验收脚本修订

桌面 GUI 页面通道仍受原有限制，独立 Edge 环境的诊断记录如下；独立真实宿主的安装与 HTTP 结果已单列：

- Edge 主程序与版本目录 158.0.4370.45 的可执行文件均存在，二者 SHA-256 相同。启用 stderr 日志的独立 about:blank 探针，首轮 164 ms、同 profile 第二轮 60 ms 后均 code 0、stdout / stderr 为空，没有 DOM 输出。探针正确以 exit 1 表示验收未执行。
- 独立 profile 的 Last Version 为 158.0.4370.45，已有初始化文件；因此不能把主进程退出直接解释成“浏览器从未初始化”，也不能据此认定页面已经执行。现有证据尚未定位根因。
- HKCU / HKLM 下 Edge 的 UserDataDir、RemoteDebuggingAllowed、DeveloperToolsAvailability 六项只读查询均未找到对应键值；这不证明系统不存在其他策略。
- 新的 PowerShell 诊断脚本被未签名脚本执行限制拦截；没有更改执行策略或改走其他脚本宿主。tasklist 仅用于查看进程编号，未读取用户浏览器命令行或操作其窗口。

同时修正了独立[浏览器 fixture](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/fixture-browser.js>)的一处错误：runtime plan 本来不包含 schemaVersion，原断言错误地要求它等于 2。现从 POST 返回的 saved.config.schemaVersion 验证配置格式，并独立检查 plan 的 Suite act。内存前置流程先复现 false，再验证修订后为 true，随后刻意在 DOM 边界停止；这只是验收脚本前置合同验证，不是 DOM、媒体或真实浏览器通过记录。

最终 tarball SHA-256 仍为 576c439b6c3430cda3c538398342f1b509c912e1fb7900ddc3eb7e8d98ff9945。桌面磁盘已安装 0.6.2，整机重启后的加载版本已确认为 0.6.2；冷启动的人工目测待做，独立宿主安装与回滚证据保持有效。

## 发布与市场条目（2026-11-30 23:45）

- GitHub Release [v0.6.2](https://github.com/zeki520/dsh-boot-nexus/releases/tag/v0.6.2)：tag 指向 `61104a1`（轻量 tag，内容是已测试的 0.6.2 工作树），附件 `dsh-boot-nexus-0.6.2.tgz` 263,684,713 字节，SHA-256 `576c439b…9945`，与本机安装用的包逐字节相同。
- 本机到 uploads.github.com 的链路不稳定：gh 首轮 408 Upload body timed out，其后 TLS 握手超时，curl 直接握手失败。改由 GitHub 托管 runner 从 tag 重新 `npm pack` 并上传，见 [release-asset.yml](<F:/dsh插件工作区/dsh-boot-nexus/.github/workflows/release-asset.yml>)，提交 `5e84b1d`。runner 在 Node 24 / npm 11 下产出的包 SHA-256、SHA-1 与大小同本机完全一致，说明 `npm pack` 可复现；发行说明里的校验值描述的就是线上附件。
- 市场条目早已存在（PR #15017 首次收录、#15436 升到 0.6.0，条目文件里现在是 v0.6.1），所以这次不是新投稿而是版本升级：PR [#20158](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/20158) 只把 `tarball:` 从 v0.6.1 指到 v0.6.2，其余字段不动。
- 发布用的工作流留在 main 上，下次发版可以直接 `gh workflow run release-asset.yml -f tag=vX.Y.Z`，不必依赖本机上传。

