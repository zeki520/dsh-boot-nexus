# dsh-boot-nexus v0.9.2 发布工程报告

记录日期：2026-12-07（UTC+08:00）。这是入包工程快照；最终 commit、资产 bytes/SHA-256 与发布状态写包外 receipt/Release 校验附件，避免报告对自身安装包产生哈希自指。

**当前裁决：REVISION REQUIRED。** 四项核心 P2 已修，完整自动回归 530 项、529 pass / 0 fail / 1 skip 已通过；r2 的真实 CLI 安装/卸载、服务 5/5、包内回归 7/7 和 462/462 文件映射均通过。独立包检查后另登记 BSD 全文缺项 N092-P2-08，源码已补，当前 r3 prepack pending，尚未重包或实装。正式宿主 GUI、指定媒体来源及再分发总门禁、正式浏览器恢复演练仍未闭环；没有执行公开 commit/push/tag/Release/市场 PR 写入。

## 1. 当前环境与目标

目标为源码、候选包、实际宿主、GitHub Release 与市场既有条目闭环。用户已授权最终 commit、push、tag、Release、上传与市场更新，执行以质量门禁为前提。

- 正式宿主：@deepseek-ai/dsh-desktop-runtime@0.2.2-rc.5，由只读解出的 ASAR manifest 确认；宿主未修改。
- 原 ASAR：209083007 bytes；SHA-256 83056cd15d2bd3d42c076362dfb07d2c4b920d579f1c374680dd34bbf2a2877d。
- Node.js 24.22.1，npm 11.19.1。正式 desktop 内已安装 Nexus 0.9.1 实际解析 @deepseek-ai/schemastery@3.18.5；ASAR 提取 rc.5 接口夹具解析 3.19.0；候选源码根没有安装 peer。
- 实际额外市场消费者：dshmarket@1.86.1，仓库 dsh-market/dsh-market；与宿主 format-1 Discover 分开核对。

## 2. 工程基线、数据保护与回滚

| 证据层 | 本轮起始事实 | 处理 |
| --- | --- | --- |
| 原源码副本 | main，package 0.6.2，落后远端；既存未跟踪文档 | 原样保留 |
| 发布工作树 | release/0.9.2-audit-20261207，基于 5a994b0b61ae78fafc7c83dbedf6548ce7546dc9 | 隔离准备 |
| 远端主分支 | zeki520/dsh-boot-nexus，main，package 0.9.1 | 写入前再读 |
| 实际安装插件 | 0.9.1 | 仓库外备份 |
| 最新公开 Release | v0.9.1，2026-12-06T08:19:28Z | 保留 |
| v0.9.1 tag | annotated d6f992069f853469c729fcde4eba47590000696e，peeled ae0444203783a627a819f235756a1b75dcbee85d | 不重写 |
| 市场主条目 / 公开 catalog | v0.6.2 固定 tarball，version=null | 尚未更新 |
| 已有 PR #21374 | 原目标 0.9.1，open | 准备原地升级 |
| v0.9.2 tag / Release | 远端查询未见 / release not found | 发布前再查冲突 |

origin 为 https://github.com/zeki520/dsh-boot-nexus.git。v0.9.1 至当前 main 的六个提交只涉及两个 README，业务源码相同。主会话于 2026-12-07 01:49 +08:00 再作只读查询：latest 仍 v0.9.1，matching-refs/tags/v0.9.2 返回 []，PR #21374 OPEN 且 head 22b76955ab5b4f62adeaae0ccda12b0d6e7e8aea 未改；原市场条目 Git blob 0f2c710a7bcb48185ebef2fb3fc9786f4a48f457 仍指向 0.6.2。发布前仍须即时再查冲突。

安装插件、profile 与配置已备份到仓库外；原媒体 14 项有 SHA 清单和 205998801 bytes 回滚副本。个人目录、媒体名称、原始配置、cookie、密钥和备份日志不进入公共报告。文件副本不代表浏览器本机存储已完成恢复演练。旧官方 0.9.1 回滚包已核验，配置/patch/package/lock/14 项媒体的私密 baseline manifest 已建立；正常用户状态 18/18 与备份一致。可执行步骤与准确指纹见[回滚指南](<ROLLBACK.md>)。双轨恢复演练仍需验证，先留失败现场，再按目标环境恢复。

## 3. rc.1 → rc.5 深度兼容

详见[宿主兼容报告](<HOST-COMPATIBILITY.md>)。官方五个 tag 均取得未截断 recursive tree；相关 102 文件为 95 个 boot/client 与 7 个 WebServer/slots/market-index 文件。rc.1→rc.2 有 18 文件变化、无删除；rc.2→rc.3→rc.4→rc.5 这 102 文件同 blob，仅对所选文件成立。

实际安装宿主的兼容函数、WebServer 与注入实现 blob 与五 tag 逐项一致。兼容测试 8/8 pass；真实 Cordis/WebServer/Connection/reapply 专项 9/9 pass。十二接口矩阵覆盖 manifest/engines、注册初始化、生命周期、设置页、UI 注入、IPC、配置/存储、文件/媒体、启禁卸载重载、市场及废弃接口。没有伪造宿主版本或绕过校验。

静态、准入、真实接口夹具、隔离 CLI 安装、独立浏览器和正式桌面 GUI 分层记录；其中一层通过不推导其他层通过。

## 4. 全量审计、唯一缺陷账本与许可

审查架构/重复逻辑、状态和竞态、状态机、资源/计时器/监听器释放、异常、配置迁移、DOM/CSS、路径、依赖、许可及包完整性。定位、before/after、触发、影响、复测与状态见[唯一问题账本](<AUDIT-LEDGER.md>)。

- 四项核心 P2：Suite 设置被覆盖、本地 daily 日期、Host reapply 会话/令牌、Suite onError 误记成功；第四项 RED 4/4 failed→GREEN 4/4，联合运行时 27/27 pass。
- UI 两项独立 P2：触发文案与行为不符；静默启动提示控件仍可编辑。UI-03/04 与 Suite/daily 属同一问题，只计一次。
- 工程项：测试接入 P3；workflow 发布完整性 P2；r2 缺少 NativeDog BSD 全文的分发工程 P2 N092-P2-08。CRLF 是检查工具解释，不计产品问题。
- 历史 CAS/ABA 文档使用旧 adapter；当前/v0.9.1 owned-v2 指纹相同，独立 9/9 定向通过，未复现当前协作协议丢失。历史原文保留，不计当前 confirmed/open 或本轮修复；非协作 writer/清 revision/独立 renderer 长压仍为覆盖边界。
- 开发夹具 CDP 总节点 +240 为待定因 P3 观察，不定性产品泄漏。
- Suite MIT 与 NativeDog BSD 全文均已补入源码，精确匹配固定上游 blob。whale 的 media/*.mp4 BSD 范围有明确依据，不要求逐个点名 Nexus；完整输入 SHA、指定 2K 变换与原始提供关系仍待证。bigfish NOTICE 确有再分发及商用/二改说明，Nexus 具体情形仍待核实，不写成全面禁止。媒体来源总门禁不计产品漏洞；包内实际全文缺项单列工程 P2，r3 收录另验，见[许可记录](<DEPENDENCY-LICENSE.md>)。

本轮唯一 confirmed 为 P0=0、P1=0、P2=8（产品 6、工程 2）、P3=1（测试设施），合计 9 个唯一 ID。另有历史 P2 校准记录 1、P3 待定因观察 1，均不混入 confirmed。原 8 项为基线既有问题；N092-P2-08 确认于 r2，基线已有/本轮引入分类待定，不强写全部 9 项为历史问题。已审查范围尚未确认本轮代码改动造成的运行退化或宿主上游缺陷。workflow 15/15+8/8 已通过；源码已补的分发全文须在 r3 单独验收。

## 5. 功能回归覆盖

| 功能组 | 本轮证据层 | 正式 rc.5 用户路径 |
| --- | --- | --- |
| Animation / Suite / 550C-UEG；固定/随机/频率互斥/跳过/超时/交接恢复 | 自动回归、真实接口与状态机夹具 | 三引擎音画 not-run |
| BGM/语音/音效、分类音量、淡入淡出、试听/导入改名移除 | 浏览器音频/codec/Blob/Storage 与自动断言 | 扬声器/设备切换 not-run |
| 视频/图片启禁、随机、格式、释放 | 自动化、探测取消、20 轮观测 | 大视频/硬件解码 not-run |
| 八区设置、保存/撤销/预览/迁移、主题/缩放/诊断 | React + Edge 4/4；四档容器、200% 字号 | 正式落盘/重启/OS DPI not-run |
| 屏保/壁纸、Suite/UEG 身份卡/照片/QR、文字/日志/减少动态 | 扩展 65/65 与静态映射；扩展在核心改动前执行 | 正式完整链 not-run |

[UI 专项](<UI-ACCEPTANCE.md>)明确真实组件与合成 Host/媒体边界。历史 README 徽章不作为本轮通过数。

## 6. 性能对照

同条件独立 Edge/React development 夹具：七个 fresh context、相同配置、六条合成图片；不解码真实视频。

| 指标 | v0.9.1 | 0.9.2 | 解释 |
| --- | --- | --- | --- |
| firstCardPaintMs 中位数 | 复测 149.8ms；较早 120.9ms | 121.4ms | 两次 RAF 就绪代理，非 FCP/LCP/宿主启动；波动足以解释差值 |
| 20 轮后活 DOM | 1248→1248 | 1251→1251 | 静置及 GC 后 |
| CDP JS 监听器 | 358→358 | 358→358 | 该类无增量 |
| CDP 总节点增量 | +240 | +240 | retaining path 未定位，P3 观察 |
| V8 used heap 增量 | +373124 bytes | +365392 bytes | development 夹具，非零泄漏证明 |
| 卸载后活 DOM / 卡片 / 探测容器 | 18 / 0 / 0 | 18 / 0 / 0 | 非全部 native 内存证明 |
| 正式 CPU/GPU/RAM/idle/三引擎首帧 | not-run | not-run | 覆盖缺口 |

环境和原始数值见[UI 性能证据](<UI-ACCEPTANCE.md#同条件夹具测量>)。不降画质、不删功能、不关闭特效，不声称因果提速。

## 7. 最低宿主声明与实际准入

manifest 精确下限为 engines.dsh: >=0.2.2-rc.1。实际 rc.5 export 在 exemptions={} 下执行；版本向量是函数输入，真实宿主未变。

| 输入版本 | 实际宿主准入 | 已安装 dshmarket 1.86.1 纯函数 | 真实运行 |
| --- | --- | --- | --- |
| 0.2.2-rc.0 | false | incompatible | 不适用 |
| 0.2.2-rc.1 | true | compatible | not-run |
| 0.2.2-rc.2 | true | compatible | not-run |
| 0.2.2-rc.3 | true | compatible | not-run |
| 0.2.2-rc.4 | true | compatible | not-run |
| 0.2.2-rc.5 | true | compatible | 接口夹具通过；正式 GUI not-run |
| 0.2.2 | true | compatible | not-run |

实际 includePrerelease:true 也可准入更高核心预发布，不等同未来运行兼容。dshmarket 首条探针有括号语法错误 exit 1，修正后真实执行 exit 0；失败不计 pass。线上卡片可见状态仍待验。

## 8. 0.9.2 版本源统一

package、常量、当前 README/CHANGELOG、生成物及最低宿主已更新为候选 0.9.2，历史归档保留。最终包、tag、Release、安装及市场仍须对齐。v0.9.2 冲突、同名资产异字节、远端非快进均停止，不强推或覆盖。

## 9. 自动化与故障注入

| 本轮执行 | 结果 | 证据口径 |
| --- | --- | --- |
| 起始 npm test | 504：481 pass / 15 fail / 8 skip；约 39.9s | 11 旧 Host 路径 MODULE_NOT_FOUND、4 缺 Playwright；保留原始失败 |
| 接入修复后一轮全套 | 526：525 pass / 0 fail / 1 skip；39.9978785s | 一项 Windows symlink 权限 skip；七项 Suite 路径全部执行；在终审第四修复之前 |
| 实际宿主兼容 | 8/8 pass | 五 tag/实际函数/synthetic parser 边界分别注明 |
| 真实 rc.5 接口/reapply | 9/9 pass | 真实接口隔离调用，非正式 GUI |
| Suite 错误成功标记 | RED 4/4 failed→GREEN 4/4；联合运行时 27/27 pass，508.6268ms | session/daily × timeout/frame-error |
| React + Edge UI / 扩展组 | 4/4；65/65 | UI 补丁后 / 核心改动前独立执行 |
| build | 550C 327059 bytes / 13 parts / 86 verified；runtime 87595 bytes | 软预算 warning，硬 98304 bytes 内；最新修复后已重建 |
| 第四修复后 fresh 全套 | 530：529 pass / 0 fail / 0 cancelled / 1 skip；39320.0846ms | 唯一 skip 为 Windows symlink 权限 |
| workflow tag / 实际 shell step | 15/15；8/8 pass | 精确 refs/tags、包/Release 对齐、资产冲突停止 |
| r2 包历史 | CLI add/remove 均 exit 0；服务 5/5；包内回归 7/7、0 skip、529.0803ms；映射 462/462 | r2 时点实测，随后独立研究确认该包缺少 BSD 全文 |
| 许可与文档增量后的 r3 | prepack pending | 尚未打包/安装；全文逐字/6 标记、包源对账和生命周期须重新验收 |

全套环境：DSH_INSTALLED_ROOT 为实际 rc.5 只读解包根，NODE_PATH 为已有 unified-card 夹具依赖根（版本已确认，无锁文件）；未安装全局依赖。最终 fresh 全套日志 SHA-256 f06666ff21db5d8f345e9f521e34706627d08cd9b9b4e82f82aefcc2712b1ee2，原日志保存在仓库外；此前 525-pass 日志单独保留。本次仅增 BSD 全文、CREDITS 引用和工程文档；开发者对照 r2 映射复核 92/92 文件未改，范围为 32 src、3 lib、6 scripts、47 tests、package.json、目标 NOTICE/template/视频。父会话/文档角色另核 runtime 与目标素材指纹；本次没有重复完整代码测试，代码证据保留在相同代码哈希的适用范围内，r2 安装记录不覆盖新 r3。坏媒体/空池/坏配置/超时/音频拒播/重复初始化/连续跳过/启禁卸载/保存失败/Host 异常以专项断言为准，不降级断言；skip/not-run 单列。未配置的 lint/type 脚本据实 NA。

## 10. 正式 rc.5 安装与真机验收

正式 DSH browser lane 返回 WCU_POLICY_DENIED: this address belongs to the DSH host. 未换端口、转发 cookie 或改宿主绕行。独立浏览器不等于正式桌面。

更早验收包曾真实 rc.5 CLI 隔离安装 exit 0（约 3.4s，4 packages），后续被 Suite 修复取代，仅保留历史。随后冻结 r2 已通过真实 rc.5 CLI add/remove（均 exit 0）、安装包服务 5/5、包内回归 7/7，以及 462/462 文件大小/SHA-256 映射；卸载后 MODULE_NOT_FOUND 作为移除成功观察。原正式用户状态 18/18 和隔离配置/媒体哨兵 2/2 保留，正式 desktop 仍为 0.9.1。

独立研究再检查 r2 的 462 regular 成员、完整 269 文本/代码/文档/嵌套 gzip，NativeDog 版权/三 BSD 条件/免责声明首尾六标记全 0。该分发全文缺项现已在源码补入：1851 bytes、SHA-256 330e0020133703d282220551e8d831c7efb8f09fe8f9c6cff942d098b1185072、Git blob 42e61dc0151ad38253be77d731771ccc1d1d9391；根 CREDITS 最小引用同步新增，原 NOTICE 和媒体不变。新 r3 prepack pending，须统一重包后验证全文/引用、资源映射、CLI 安装和生命周期，r2 回执不追溯改写。

正式三引擎、声音、屏保、保存重读、刷新/重启、启禁清理、OS DPI、市场卡可见验收与正式浏览器双轨恢复演练仍 not-run。

## 11. GitHub 发布工程门禁

原[Release workflow](https://github.com/zeki520/dsh-boot-nexus/blob/main/.github/workflows/release-asset.yml)仅 workflow_dispatch，上传已有 Release，不创建 Release；tag push 无自动触发。最小硬化已落实：精确 SemVer、包版本/已存在 Release 匹配、同名资产停写、upload 无 clobber；精确 tag 15/15 与真实 shell step mock-gh 8/8 已通过。

本轮仍上传最终实装的同一份本地字节，不同时触发 CI 重包覆盖。基准原始 CRLF 已验证；采用 git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check BASE，保留真实尾空格/tab 检查；Standards 独立执行 exit 0。不宣称默认 diff --check 通过。详细门禁见[清单](<RELEASE-CHECKLIST.md>)。

## 12. 市场机制与三种消费者

| 层级 | 当前事实 | 0.9.2 验收 |
| --- | --- | --- |
| GitHub | v0.9.1 最新，0.9.2 未发布 | tag/asset/hash |
| YAML / 网站 plugins.json | v0.6.2 固定 tarball，version null，stars 6 | 原 YAML→固定 tag manifest→releaseManifest |
| 实际 dshmarket 1.86.1 | 默认网站 plugins.json；含“未声明宿主要求”原提示 | 原 URL 卡片 requirement、版本、更新终态 |
| 宿主 format-1 index.json | 官方 builder 只收 npm 版本；Nexus npm:null 未收录 | 上游收录能力缺口；YAML 更新不自动填入 |
| 原 PR #21374 | 0.9.1，open | 门禁后复用，当前未写 |
| 本机卡最终可见状态 | 正式宿主页工具受限 | not-run |

保留原 data/plugins/zeki520__dsh-boot-nexus.yml、URL/name/category/icon，复用[PR #21374](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/21374)。同 repo star 来源、以 plugin.url 定位的收藏、term=plugin:zeki520/dsh-boot-nexus 的评论线程继续关联；star 数可自然变化。

实装源码：client/client.js:10287–10295 有 requirement 显示 DSH 范围，basis=undeclared 显示原提示；lib/regions.js:84 指向官方 plugins.json；lib/routes.js:4419–4513 优先精确 releaseManifest，缺失再查固定 tarball tag；缓存键含 URL+tarball。代码支持本路线，不代替实际卡片截图。详见[市场官方依据](<MARKET-UPDATE-PLAN.md>)。

认证可用：zeki520 对插件仓及自有 catalog fork 有 push/admin/maintain，对上游无 push；不输出密钥。GitHub 发布、PR 提交/审查/合并、网站部署、npm catalog 与本机刷新独立记录，未齐为 MARKET PENDING。

## 13. 独立交叉终审

Standards/Spec 两轴独立审查已发现并推动第四项 Suite P2 修复；最新源码及生成物终审均为候选代码合入 PASS。生成 runtime 87595 bytes，SHA-256 159576e57128d99b90f011ce3b0c8827a61b826df6681a9a8e25b9235ab504c9，与 meta 0.9.2 一致；默认加载生成物的 session/daily×done/error/timeout/frame-error 八项探针全通过。父会话另用真实 rc.5 执行兼容+回归 15/15，0 fail/skip/cancel，560.5344ms；一次性 cr-at-eol diff --check BASE exit 0。r2 最终包生命周期另有 5/5 和 7/7 实测，但新增分发全文/文档后的 r3 仍须独立验收。正式 GUI、指定媒体来源及再分发总门禁、数据保护门禁未齐，正式发布维持 REVISION REQUIRED。

本次 BSD 全文/CREDITS 两个源文件的独立 Standards 增量复核为 PASS、0 缺项；固定上游 HTTP 200 全文逐字相等，两个原 NOTICE 与两个 MP4 对照 r2 映射 4/4 相同。files 白名单和祖先 ignore 静态检查支持收录；该复核没有覆盖本次尚未冻结的报告，也没有实际检查未生成的 r3 包。报告增量须另作 Spec 复核，r3 prepack/收录/实装仍 pending。

## 14. 交付账本与风险

| 交付项 | 当前状态 |
| --- | --- |
| 最终 bytes/SHA-256/commit/tag | r3 prepack pending；只在包外 receipt/Release 附件登记 |
| r2 及更早验收包 | r2 实装/卸载、5/5、7/7、462/462 历史保留；不覆盖新 r3，旧包不替换 |
| GitHub v0.9.2 | 未发布 |
| 市场 0.9.2 | 本地候选，原 PR 尚为 0.9.1 |
| 数据保护 | 配置/插件/媒体私密备份已做；浏览器恢复演练 pending |
| 自动化 | 最新 530 项、529 pass / 0 fail / 1 skip；workflow 15/15+8/8 |
| 真机/性能 | 独立夹具对照；正式音画/CPU/GPU 等 not-run |
| 许可 | Suite MIT 源码/旧包已核；NativeDog BSD 源码全文已补、r3 随包待验；whale 范围已有依据，来源链/bigfish 具体情形未齐 |
| 裁决 | REVISION REQUIRED |

只有公共与本机用户路径均证实为 RELEASED；GitHub 已发但上游审核/传播未齐为 MARKET PENDING；质量门禁未齐为 REVISION REQUIRED。

## 15. 自主闭环与交付入口

最新全套、源码/生成物独立终审与 r2 实装已通过；本次仅补分发全文和文档，不虚构代码重跑。文档冻结后由主会话统一启动 r3 prepack、全文/资源对账、隔离安装与最终包验收。正式访问限制、浏览器恢复和媒体来源/具体分发情形分别保留具体验收缺口。既定授权不跳过门禁，不改无关插件/宿主。

- [问题账本](<AUDIT-LEDGER.md>)
- [宿主兼容](<HOST-COMPATIBILITY.md>)
- [UI 专项](<UI-ACCEPTANCE.md>)
- [依赖/许可](<DEPENDENCY-LICENSE.md>)
- [发布清单](<RELEASE-CHECKLIST.md>)
- [市场路线](<MARKET-UPDATE-PLAN.md>)
- [候选说明](<RELEASE-NOTES.md>)
- [回滚指南](<ROLLBACK.md>)
- [候选条目](<market-entry-candidate.yml>)与[PR 正文](<MARKET-PR-BODY.md>)
