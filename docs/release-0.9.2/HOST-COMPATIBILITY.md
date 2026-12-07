# dsh-boot-nexus 0.9.2 — DSH rc.1 至 rc.5 兼容性证据

本报告建议保留 `engines.dsh: ">=0.2.2-rc.1"`，并把版本准入、源码契约、隔离宿主夹具、已安装 GUI 四种结论分别记录。真实 rc.5 版本匹配器已实测该范围；它排除 rc.0，接受 rc.1–rc.5 和 0.2.2。该结果还接受多个未来预发布版本，含义仅为准入，未证明未来宿主运行兼容。

## 1. 审计对象与证据边界

- 用户最初指定目标 0.9.2；实机 profile 安装包为 0.9.1。0.9.2 是隔离修复工作树中的候选版本，未把实机安装版本当作 0.9.2。
- 原始工作区顶层副本曾为 0.6.2；本报告分析隔离候选仓库中的 0.9.2，文内插件源码与测试链接均相对仓库路径。
- 实机宿主来自桌面分发包的 `resources/app.asar` 归档，SHA-256 为 `83056cd15d2bd3d42c076362dfb07d2c4b920d579f1c374680dd34bbf2a2877d`。标准 ASAR CLI 提取副本的 `dsh/package.json` 报告 `0.2.2-rc.5`。
- 宿主通过标准 ASAR CLI 提取至独立临时目录；`DSH_INSTALLED_ROOT` 指向提取后的 `dsh/` 根目录。测试导入该副本的真实发布代码；原归档、宿主版本和校验设置均保持原样。
- 审计针对当前已运行的产品 GUI。浏览器工具返回 `WCU_POLICY_DENIED`，该会话未取得交互真机证据；不把已有源码检查或 HTTP 夹具计作 GUI 通过。
- CodeGraph 状态工具报告 CLI 未在 PATH；匹配的 DSH 插件技能已载入，随后使用原生文件读取与官方 GitHub API。没有借缺失索引虚构调用图。

## 2. 官方版本基准

以下是官方仓库已解析的 tag 对象。对每个 tag 读取完整递归树，五次返回均为 `truncated: false`。

| 官方 tag | tag 解析 SHA |
| --- | --- |
| [dsh-v0.2.2-rc.1](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.1) | `66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db` |
| [dsh-v0.2.2-rc.2](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.2) | `ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c` |
| [dsh-v0.2.2-rc.3](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.3) | `38a6a5c965aa99ab525161efb7cc5cf1fe62fced` |
| [dsh-v0.2.2-rc.4](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.4) | `3f321d32bfe382212a8ed8785c1d47a5a300aa23` |
| [dsh-v0.2.2-rc.5](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.2.2-rc.5) | `9c2670d3bce5275e0d1610272958121af87787bb` |

比较范围是 102 个相关源码文件：app-boot、plugin-manager、plugin-market、config-editor、client modules、ui-settings、connection、hmr、resources，以及 webserver、ui-slots、plugin-market-index。rc.1→rc.2 有 18 个文件变化、零删除；这 102 个文件在 rc.2→rc.3→rc.4→rc.5 的 blob 完全一致。该结论限定这些目录和文件，并非“整个 DSH 后续无变化”。

初次 GitHub compare 的 rc.1→rc.2 区间有 1568 次提交，文件列表受到 300 条上限影响。未用该截断列表中的“没有命中”证明接口不变；最终结论来自完整递归树的同路径 blob 比较。

最关键的 [plugin-compatibility.ts](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/boot/app-boot/src/plugin-compatibility.ts#L44) 在五个 tag 都是 blob `2e4ca5736a775aceadb0a2a10140af61f94ed2ac`。WebServer 两个文件也完全一致：`index.ts` 为 `6d613e8a4982470dffb75a3a02ccf07470f0f677`；`injections.ts` 为 `79734fd34a2bb08a20fe903460749b0615795b20`。

对 ASAR 提取的这三个源码文件执行只读 git hash-object，得到的三个 blob 与上列官方值逐个一致；这将当前安装代码与官方 tag 证据直接关联。安装版 app-boot/lib/index.js 的 SHA-256 是 `a8d2138bb274bd982079df14a615f6c0d5d7589c9faeae81973128a72293b6de`；专用测试直接导入该发布实现。

## 3. 真实宿主版本匹配实测

宿主实现导出 `evaluatePluginCompatibility(manifest, exemptions = {}, runtimeVersion = getDshRuntimeVersion())`。`getDshRuntimeVersion()` 读取 app-boot 自身发布包版本；内部关键语句是：

```js
return range.trim() !== '' && semver.satisfies(runtimeVersion, range, { includePrerelease: true })
```

当 manifest 自有 `engines.dsh` 时，匹配器直接使用它；旧的 `@deepseek-ai/dsh` 或 `@deepseek-ai/dsh-*` peer 检查只在该字段缺省时发生。Schemastery peer 不属于该兼容性兜底。原 0.9.1 只有 Node engine 和 Schemastery peer，因而对 rc.0 也获得“无不兼容项”结果，未表达 rc.1 下限。

候选声明来自 [package.json](../../package.json#L60)。回归测试调用已安装发布代码的导出函数，所有版本值只作为函数已有的第三参数输入；未改动宿主 package.json，未注入 exemption。

| 传给真实 rc.5 匹配器的 runtimeVersion | `>=0.2.2-rc.1` 结果 | 实际解释 |
| --- | --- | --- |
| `0.2.2-rc.0` | 不准入 | 返回 `requirements['engines.dsh']`，`exempted: false` |
| `0.2.2-rc.1` | 准入 | 范围边界本身 |
| `0.2.2-rc.2` | 准入 | 准入夹具 |
| `0.2.2-rc.3` | 准入 | 准入夹具 |
| `0.2.2-rc.4` | 准入 | 准入夹具 |
| `0.2.2-rc.5` | 准入 | 另用默认版本参数验证当前真实版本 |
| `0.2.2` | 准入 | 稳定版版本值夹具 |
| `0.2.2-rc.6` | 准入 | 未来版本语义探针，未运行该宿主 |
| `0.2.3-alpha.0` | 准入 | includePrerelease 为 true |
| `0.3.0-alpha.0` | 准入 | 同上，且范围无上限 |
| `1.0.0-rc.1` | 准入 | 同上，不代表跨大版本运行验证 |

不要把范围改成 `>=0.2.2-0`：它会把 rc.0 放入。也不要为了描述“目前测到 rc.5”就随意添加上限；范围应表达维护者支持策略，真机支持版本另列。未来出现新 tag 后，仍需对新增 API 和产品运行重新验收。

## 4. 十二接口兼容矩阵

“静态相符”表示源码契约与插件调用对齐；“夹具通过”需要对应执行结果；“未执行”不是通过。

| 审计面 | rc.1→rc.2 官方差异 | rc.2→rc.5 相关源码 | 插件绑定与 rc.5 结论 |
| --- | --- | --- | --- |
| manifest / engine | bundle 平台声明新增 WSL 支持；版本匹配函数不变 | 相同 | [manifest](../../package.json#L49) 使用 bundle patch、web client 与精确下限；真实版本与市场边界 8 项测试通过 |
| 注册 / 服务依赖 | app-boot 与 manager 增强包操作；未删除当前 WebServer 契约 | 相同 | [入口](../../src/index.js#L102) 导出 Cordis apply、Config、inject；静态相符，实机候选激活未执行 |
| 生命周期 | ClientEntries 初始 create 失败改为日志隔离，单项失败不再中断全部启动 | 相同 | [effect 所有权](../../src/index.js#L406) 对事件和路由挂 disposer；静态相符，产品停用回收未执行 |
| 配置页 / schema | settings launcher 的 openSettings 新增可选 sectionId | 相同 | [host Config](../../src/index.js#L73) 仅配置路径；业务表单走插件自己的配置模型，没有调用变更的 launcher 参数 |
| UI 槽 / 模块 | ui-slots 类型层与 renderer 注释变化；ClientEntries 失败隔离 | 相同 | [注册](../../src/client/index.js#L2533) 用 slots.inject/register，贡献 plugins.item 和 plugins.bundle.config；公开槽接口静态相符，真实卡片交互未执行 |
| IPC / 请求信任 | client connection 目录相同 | 相同 | [createTrustFence](../../src/host/routes.js#L44) 委托 connection.requestRejection；媒体和配置走 HTTP/WebServer，未据此声称 Electron 原生 IPC 已验证 |
| 存储 | 所选 host seam 无对应破坏性变更 | 相同 | [路径](../../src/index.js#L131) 使用 DSH_HOME 下独立 JSON/媒体目录；[写入](../../src/host/config.js#L479) 有并发检查，宿主 settings 与业务配置不是同一持久化源 |
| 媒体 | WebServer 与 connection 相关源码相同 | 相同 | [Range 实现](../../src/host/routes.js#L113) 保留 HEAD/206/416 和私有媒体路径；实际浏览器解码、首帧、音量策略未执行 |
| 禁用 | manager 管理模型有更新，但未改变插件局部 enabled 的含义 | 相同 | [enabled 检查](../../src/index.js#L394) 只控制页面注入；host 停用由 effect 回收，两条路径分别验收 |
| 卸载 | manager 新增 expected identity 与安装失败回滚检查 | 相同 | [路由回收](../../src/host/routes.js#L342) 返回幂等 disposer；未在实机执行 remove_bundle，也未删除用户 JSON/媒体数据 |
| 重载 | ClientEntries 启动隔离改善；HMR 目录无变化 | 相同 | [每次 apply](../../src/index.js#L103) 重新生成播放 session 与路由 token；[卡片撤回](../../src/client/index.js#L2563) 清理旧注册；实机热重载未执行 |
| 市场元数据 | format-1 的 null 元数据归一化、Git 更新路径；engine 字段仍在每版本对象 | 相同 | 真实 parser/adapter 合成夹具通过；Nexus 的 GitHub tarball 市场链路另见下一节，未宣称线上已传播 |

官方变更的对应证据是 [bundle-platform.ts](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.2/packages/boot/app-boot/src/bundle-platform.ts#L24)、[ClientEntries](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.2/packages/client/modules/src/client/entries.ts#L77)、[settings launcher](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.2/packages/client/ui-settings/src/client/contract/slots.ts#L164)、[manager operations](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.2/packages/boot/plugin-manager/src/operations.ts#L290) 和 [BundleInfo](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.2/packages/boot/plugin-manager/src/types.ts#L104)。Nexus 当前代码没有读取被改名的 BundleInfo.updatable 字段；因此未添加为此变化服务的运行分支。

## 5. 市场：真实 tarball 消费链路与格式夹具分开

Nexus 当前市场条目 `npm: null`，源为 GitHub tarball。awesome-dsh-plugin 的 [release-manifest.mjs](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/scripts/lib/release-manifest.mjs#L2) 按条目 tarball tag 读取发布包 package.json，提取 version 和 engines.dsh；probe-releases 将结果落到 release 数据，build-site 再传播到网站 plugins.json，供网站和 dsh-market 卡片消费。因此候选发布应验证“指定 tag 的真实发布包 → release 数据 → plugins.json/详情卡”的版本与引擎字段。

官方宿主 Discover 使用的 format-1 index.json 是另一条链路。[market-index.mjs](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/scripts/lib/market-index.mjs#L119) 在缺 npm 时计入 skipped.noNpm；当前 GitHub-only 条目缺每版本 commit 资料，构建器直接跳过。更新 YAML 的 tarball 版本不会自动让 Nexus 进入官方 format-1 Discover。不要擅自改为 npm 包或更改包身份来隐藏该差别。

回归测试里构造的 format-1 npm source 是合成协议夹具，不是 Nexus 当前上架描述。它只证明以下真实宿主契约：

1. `plugins[].versions[].engines.dsh` 被真实 parser 保留，并交给 market compatibilityOf 的真实源码适配器，再调用真实 host evaluator。
2. 把 engines 放在 index 顶层或 plugin 顶层，会被 parser 丢弃；未声明每版本 engines 时，rc.0 获得 compatible=true。
3. `workspace:` 范围和无效 SemVer 范围会被真实 parser 拦截。
4. 这些通过不证明 Nexus 在线条目已更新，也不证明候选已经进入 Discover。

格式字段的官方代码见 [market-index engines 与 marketVersion](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/util/plugin-market-index/src/index.ts#L211) 和 [market adapter](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/boot/plugin-market/src/index.ts#L513)。若用户另行要求官方 Discover，应记录为上游 GitHub-only 格式表达能力缺口，另立范围。

## 6. 已执行验证与待补验证

审计时已从候选仓库根目录执行专用测试，结果为 8 tests、8 pass、0 fail、0 skip，退出码 0。下面使用可替换的提取目录示例；将 `DSH_INSTALLED_ROOT` 设为实际提取的宿主根目录后执行：

```bash
DSH_INSTALLED_ROOT=/path/to/extracted/dsh node --test test/host-compatibility-092.test.mjs
```

测试源见 [host-compatibility-092.test.mjs](../../test/host-compatibility-092.test.mjs#L8)。未设置环境变量时，七项真实宿主测试显式 skip，只有 manifest 声明检查运行；该模式的绿色结果不代表宿主矩阵已跑。测试特意断言实际被导入宿主为 rc.5，方便发现误用旧安装路径。

| 版本 / 环境 | 准入 | 官方源码契约 | 真实产品 GUI / 安装流程 |
| --- | --- | --- | --- |
| rc.0 版本值 | 已实测排除 | 未审计其运行 API | 未执行 |
| rc.1 | 已实测允许 | 官方 tag 已比较 | 未启动 rc.1 产品 |
| rc.2 | 已实测允许 | 官方 tag 已比较 | 未启动 rc.2 产品 |
| rc.3 | 已实测允许 | 官方 tag 已比较 | 未启动 rc.3 产品 |
| rc.4 | 已实测允许 | 官方 tag 已比较 | 未启动 rc.4 产品 |
| rc.5 | 真实发布模块 + 默认实际版本已验证 | 已与安装包对应 API 核对 | 安装候选、卡片、停用、卸载、重载均未执行 |
| 0.2.2 / 未来预发布值 | 函数夹具允许 | 未审计未来运行实现 | 未执行 |

现有 [verify-host-550c.mjs](../../scripts/verify-host-550c.mjs#L142) 可导入真实 Cordis/WebServer/connection/credentials 建立隔离宿主夹具；它显式构造最小 index，没有产品壳和桌面 preload。该类测试即便通过，也应记为隔离宿主 API/认证/HTTP 通过，不计作真实产品 GUI 通过。

## 7. 最小修复与后续验收

1. 在 0.9.2 manifest 中声明 `engines.dsh: ">=0.2.2-rc.1"`，并保留真实 Node 下限。候选已经具有该声明；发布前应同时检查打包后的 package.json。
2. 保留专用版本/市场协议回归测试，使用真实 rc.5 提取根执行，记录非 skip 结果。
3. 将 apply 生命周期内的播放 session、suite/media/550C token 放到每实例作用域，消除同模块 disable/re-enable 复用旧身份的问题；候选目前源码已如此，运行验收由整体回归和实机记录支撑。
4. 按原 GitHub tarball 身份更新发布与网站市场元数据，检查真实 tag package.json 的 version/engines.dsh 及其 release 数据与网站卡片。不要用 format-1 合成夹具的通过替代该验收。
5. 产品级待补项目是已有授权环境中的候选安装、卡片保存与预览、首次开机/媒体播放、停用回收、重启/重载、卸载保留用户数据。执行时记录宿主实际版本与候选包摘要，不改变宿主校验或版本。

本报告仅由其所有者写入；业务修复、总回归、发布与市场操作由对应角色交付。本报告中的“候选源码已改”不是“实机安装已更新”。
