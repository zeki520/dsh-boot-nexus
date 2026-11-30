# Nexus 0.6.2 浏览器验收接续

日期：2026-11-30（Asia/Shanghai）。当前完成源码、76 项测试记录、最终包独立真实 DSH HTTP 集成，以及 0.6.2 → 0.6.1 → 0.6.2 回滚往返。后续已按用户决定完成桌面备份并安装 0.6.2，安装 exit 0；现有进程日志仍为 0.6.1，需完整退出并重开 DSH。浏览器交互、实际 Turn 标记语义和新进程的桌面冷启动仍待确认。

## 当前运行条件

2026-11-30 第三轮续做时，浏览器通道无连接，agent.state=failed；错误 BROWSER_LANE_UNAVAILABLE / startup / Microsoft Edge exited during startup (0)。独立 Edge about:blank 探针此前也没有 DOM 输出。该现象发生在插件页面执行之前，尚未定位根因。

[最终报告](<F:/dsh插件工作区/dsh-boot-nexus/docs/UPSTREAM-SYNC-0.6.2.md>)记录完整迁移矩阵和已通过项目。当前所有会话创建的临时宿主均已停止。

## 第一层：独立浏览器 fixture

前置条件是 Chromium / Edge 浏览器能正常打开一个本地页面。fixture 使用候选插件的实际 runtime、Suite 脚本和媒体，但 Host context 为桩；它验证真实浏览器行为，不验证真实宿主加载合同。

在终端启动现有 [fixture server](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/fixture-server.mjs>)：

~~~bash
node "F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/fixture-server.mjs"
~~~

读取终端新打印的 url，在可正常工作的浏览器中打开。端口每次动态分配。[历史 headless runner](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/run-browser.mjs>)固定为旧端口 54317，仅保留为先前失败记录；本次复验地址以新服务输出为准。

页面会运行 [浏览器用例](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/fixture-browser.js>)，检查 16 项结果，包括 schema 和 Suite 选择、黑幕命中、三种确认键及清理、鼠标确认、版本、iframe 加载、bridge、片头解码、skip、running / holding / 无标记、唤醒和 dispose。running / holding 标记由 fixture 创建，其成功只说明选择器在这些 DOM 条件下生效。

通过条件：页面最终 report 的 ok=true、errors 为空、16 项结果全部 pass=true、version=0.6.2。服务同时把本次报告写到以下位置：

~~~text
F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/browser-result.json
~~~

没有报告、报告不完整或任一项失败，都保留为待验收。记录本次执行时间、浏览器版本和具体失败项。fixture 会在临时 DSH_HOME 内把 boot.choice 设为 suite；这只影响验收环境。完成后在该终端按 Ctrl+C 停止服务。

## 第二层：最终包的真实宿主页

[临时 profile](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/home/profiles/nexus-candidate>)已通过最终 tarball 安装和往返回滚，当前恢复为 0.6.2。启动现有 [宿主脚本](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/run-installed-host.sh>)：

~~~bash
bash "F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/run-installed-host.sh"
~~~

打开本次终端打印的完整启动 URL，完成宿主正常的浏览器 bootstrap；重启后使用新打印的地址。这个实例使用独立 DSH_HOME，不是运行中的 desktop GUI。

| 验收项目 | 实际操作及通过条件 |
|---|---|
| 设置卡执行 | Nexus 设置卡出现，读取候选版本和临时配置；保存后刷新仍保留所选值，未涉及字段保持 |
| 冷启动与素材 | 在临时环境选择 Suite / clips 后分别重启或刷新，确认品牌、画面和音视频；交互结束后聊天区域可用 |
| 交互与退出 | 确认按钮可点击，Enter / 空格可确认；skip、完成和异常退出后没有遮罩或锁定残留 |
| 实际 Turn 语义 | 在已有可用模型的验收环境观察正在生成、holding、结束时的真实标记和屏保行为；记录真实 DOM 属性及状态，fixture 人造标记不替代此项 |
| 屏保生命周期 | 空闲进入、活动唤醒、反复切换和离开页面后清理正常；生成中符合延后规则 |
| 用户素材与旧配置 | 在已备份的验收副本中核对模板、媒体、身份字段及设置往返；保存前后比较未涉及字段 |

实际记录写明 DSH 版本、候选哈希、浏览器版本、操作与结果。HTTP 200 或源码中存在函数不替代这些运行结果。结束后在宿主终端按 Ctrl+C 停止服务。

## 第三层：桌面安装与最终验收

按用户后续决定，已先备份并安装 [最终候选包](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.6.2.tgz>)，磁盘版本为 0.6.2；配置、媒体和模板等 18 项与 [切换前备份](<C:/Users/97292/.dsh/nexus-before-062-20261130-2122>)一致。现在完整退出并重开 DSH，核对实际加载版本 0.6.2、开机画面、设置与原有素材。详细证据见 [最终报告](<F:/dsh插件工作区/dsh-boot-nexus/docs/UPSTREAM-SYNC-0.6.2.md>)。如实际运行异常，按已演练路径回装 [0.6.1 原包](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.6.1.tgz>)并恢复必要备份。

最终候选 SHA-256：576c439b6c3430cda3c538398342f1b509c912e1fb7900ddc3eb7e8d98ff9945。独立环境的 [HTTP 记录](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/result-installed-host.json>)和 [回滚往返记录](<F:/dsh插件工作区/.tmp-nexus-062-smoke-20261130/result-rollback.json>)已存在；浏览器与桌面结果尚未补齐。
