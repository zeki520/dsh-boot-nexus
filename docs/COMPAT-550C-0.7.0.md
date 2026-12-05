# 550C 上游审计与 Nexus 0.7.0 兼容矩阵

日期：2026-12-03（Asia/Shanghai）。本文合并完整上游只读审计、当前第三引擎适配证据和未验证边界。**当前是源级适配与组合验证层面的可评审候选，完整桌面客户端、首帧、音视频观感和性能尚未完成实机验收。**

## 1. 基线、范围与声明强度

- 上游 dsh-550c-boot 0.5.2，[package.json:2](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/package.json:2>)；origin https://github.com/yannicksong0106/dsh-550c-boot.git；固定提交 df7d202f62088897f476961ef87f408fb525b1ac。
- Nexus dsh-boot-nexus 0.7.0，[package.json:2](<F:/dsh插件工作区/_work/nexus-550c-20261203/package.json:2>)，计划见 [docs/PLAN-550C-0.7.0.md:1](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/PLAN-550C-0.7.0.md:1>)。当前宿主 **DSH 0.2.2-rc.1** 的静态与组合验证，不等于完整客户端实机。
- 上游审计完成时独立 git rev-parse/status 均 exit 0、工作树干净。未修改上游、未安装/构建/启动服务、未改 DSH 核心或 profile、无提交推送。本次受托落盘同样只新增本兼容文档。
- 全面审读 13 段客户端源码、533 行主机入口、5199 行发布客户端、说明/许可/署名/变更/文档、构建/提取/提交/CI/测试/verify/harness/dev、动画原稿与 UEG 页面/点云。生成客户端按构建配方比对与源码一致。第三方 QR 库检查来源头/关键适配器，不冒充逐行或外部 advisory/hash 审计；PNG/WAV 完成库存，视听/编码完整性/来源链外查未验。
- 本次文档补充读取仅限新增 adapter/runtime/routes/build/provenance/transform 和对应测试范围，没有重审整个 Nexus。测试标题只证明场景定义，最终计数/运行结果由父会话补录。
- 当前 GUI 浏览器 lane 返回 **WCU_POLICY_DENIED**。该限制从未通过 shell、desktop、其他浏览器连接或替代通道绕过；本次文档任务未操作 GUI。

状态口径：源级已适配/修补表示当前实现与变换可读；组合用例覆盖表示有确定性场景定义，父会话汇报的实际运行另列。NOT-RUN / still-unverified 表示所述真实环境没有实测结果。mock DOM/timer/audio 分支不等同真实浏览器，静态和组合也不自动升级为完整客户端 PASS。

优先级仅表示集成处理顺序，并非 CVSS 或漏洞严重度：P0 为宿主信任/安装/遮罩所有权/验收真实性门禁；P1 为主要功能、数据、生命周期；P2 为装饰/布局/作者工具边缘条件。安全候选未闭合宿主信任边界时不赋安全漏洞等级。

## 2. 当前兼容矩阵

| 项目 | 上游实现 | 实际宿主行为 | 状态 | 风险 | 源码证据 | 适配 | 结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 第三引擎与自动执行 | 原模块自动 mountOverlay 并 apply | Nexus 已有唯一遮罩/状态机，需显式 start | 源级已适配 | P0：双启动与 owner 冲突 | [src/client.js:836](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:836>)；[scripts/build-550c.mjs:129](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:129>) | 移除自动执行尾部，惰性 factory，settings/engine 分离 | 构造不播放；原随机默认保留，三引擎随机显式选择 |
| 首帧与 body | parser-time 首帧；提前设置 played | host 0.2.2-rc.1 静态/组合证据；冷启动未实测 | 分支已修补；实机 NOT-RUN | P0：黑屏/闪白/提前撤罩 | [lib/index.js:329](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:329>)；[src/client.js:425](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:425>)；[scripts/build-550c.mjs:113](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:113>) | 交给 Nexus ready；body 在 played 前检查 | 消除已证分支；闪烁与 native boot-card 交接待真机 |
| 真实 React / slots | require React；动态页面与 fallback | 传宿主实际 React 和 owner ctx.slots | 源级及组合用例覆盖 | P1：重复注册/残留 | [src/client/550c-adapter.js:88](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:88>)；[test/550c-engine.test.mjs:128](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-engine.test.mjs:128>) | 直接组合原组件，注册 disposer 归当前 owner | 保留外观/550C/UEG 与一般设置 fallback；实机顺序待验 |
| skin 共用页面 | boot 拥有页面，skin 贡献行 | 真实动态 slot；并行启用未测 | 契约保留；仲裁待验证 | P0：页面/DOM/遮罩抢占 | [src/client.js:766](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:766>)；[src/client/550c-adapter.js:149](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:149>) | 保留 slot/id/order，动态迁移并集中释放 | 禁用旧插件时仅安装共存；同启需要 owner 仲裁 |
| 模式/配色/偏好 | off/simple/full，四配色，played 时长回写 | 原键读取实际父 storage | 源码功能保留；视效未测 | P1：偏好漂移 | [src/client.js:52](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:52>)；[scripts/build-550c.mjs:153](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:153>) | 不迁移、不清空原 storage key | 默认 simple 与 amber/green/cyan/white 保留 |
| 完整 550C 动画 | 47 节点、无人机窗口、源码/终端及全阶段 | 同源外 frame 执行原 timeline | 资源和源码保留 | P1：删减或假动画 | [src/show.js:1](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/show.js:1>)；[scripts/build-550c.mjs:197](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:197>) | 13 段原模块经计数断言生成 | 不是媒体占位；节奏/观感仍待实机 |
| UEG 三幕/配音 | 地球入场→五步验证→Welcome 证件 | 嵌套同源 iframe；外层由 Nexus owner 管理 | 桥接/生命周期已适配 | P1：永不完成/嵌套异常 | [preview/ueg.html:1556](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1556>)；[scripts/build-550c.mjs:74](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:74>) | 保留原 fade，真正结束后 done，加入 watchdog | 男/女/关闭、自动播放、Enter/点击/Esc 保留；视听待验 |
| 头像/身份 | 8 字符串，256px JPEG 头像 | 桌面父存储代理与子页原生 storage 不等价 | 父存储桥已适配；大输入待验 | P1：丢图/长 URL/资源耗用 | [src/login.js:504](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:504>)；[scripts/build-550c.mjs:225](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:225>) | 真实父 storage，经 source/origin 守卫传照片 | 原照片/文字功能保留；字段/图片预算见候选 |
| QR loader | 调用 loadQrScript 但未定义 | 干净 realm 没有隐式全局库 | 缺失 helper 已补 | P1：生成/识别失效 | [src/login.js:204](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:204>)；[scripts/build-550c.mjs:167](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:167>) | 白名单本地脚本，promise 缓存，失败/卸载清理 | 消除 ReferenceError 源因；真实扫码未验 |
| QR 父子桥 | 父发 qr；原 UEG 仅收 photo/读子 storage | 桌面代理需真实消息交接 | 已补 guarded QR consumer | P1：自定义 QR 回退装饰 | [src/login-ueg.js:57](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login-ueg.js:57>)；[preview/ueg.html:1373](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1373>)；[scripts/build-550c.mjs:228](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:228>) | 派生页 need-qr，验证 parent/source/origin 后绘制 | 桥接实现存在；Desktop 完整实扫仍待验 |
| QR Unicode/大版本 | 默认 byte converter 截 Unicode；UEG 只接 21..57 modules | 本地 vendor 与 jsQR 可组合验算 | 原候选保留；最终修补结论待父补 | P1：文字损坏/装饰回退 | [preview/assets/qrcode-gen.js:743](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/assets/qrcode-gen.js:743>)；[preview/ueg.html:1448](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1448>)；[test/550c-engine.test.mjs:273](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-engine.test.mjs:273>) | 已有中文/emoji、400 ASCII、40 合法版本测试定义 | 测试标题不等于 PASS；以最终变换/日志定案，视听实扫仍待测 |
| BGM CRUD/容量 | 本地导入/选曲/试听/重命名/两击删 | 真实 File/Audio/WebAudio；父 storage 共配额 | 功能完整保留 | P1：索引与数据不一致 | [src/music.js:373](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:373>)；[scripts/build-550c.mjs:32](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:32>) | 保留原键及校验，不上传 | 并发与写失败另列；容量/volume/fade 保留 |
| BGM 切曲/graph | 旧 fade timer 误停新曲；context 仅失引用 | 必须使用原生音频对象 | 源级已修补；最终测试待父补 | P1：误停/残音/context 泄漏 | [src/music.js:594](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:594>)；[scripts/build-550c.mjs:39](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:39>)；[test/550c-engine.test.mjs:370](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-engine.test.mjs:370>) | 强制释放旧 owner，事件 identity guard，disconnect/close | 正常 fade 保留；dispose/替换强清理；设备听感未验 |
| 完成/skip/error | 660ms splash / 700ms UEG fade | Nexus 应区分 played、skip、失败 | 源级/组合用例覆盖 | P0：假成功/吞错/烧记会话 | [scripts/build-550c.mjs:121](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:121>)；[src/client/550c-adapter.js:31](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:31>) | terminal once guard；仅 CANCELLED 为 skip；其他错误 onError | 保留自然完成；失败退出主 UI，不切其他媒体池 |
| realm / timer / popup | cancel 不关闭 activeWindows；重 apply 标记旧值 | 外 frame 物理销毁收尽动画 realm | 已适配；真实启停卸载未验 | P1：跨次预览泄漏 | [src/show.js:48](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/show.js:48>)；[src/runtime/38-550c.js:84](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/38-550c.js:84>)；[src/client/550c-adapter.js:187](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:187>) | about:blank 后移除 frame；释放 slots/styles/captions/QR，reset 标记 | 上游 cancel 算法仍归档保留；真实内存回落待验 |
| 消息身份 | 原 source 检查，部分星号 targetOrigin | 固定同源 frame；opaque desktop scheme 待验 | source/origin/ns/v/nonce 已接入 | P0：跨 frame 伪造消息 | [src/runtime/38-550c.js:38](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/38-550c.js:38>)；[src/host/550c-routes.js:217](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:217>) | 外层绑定 contentWindow/origin/版本/nonce，内层 source/origin | HTTP 约束明确；opaque origin 不凭注释宣称通过 |
| 标题栏/fullscreen | Windows 透明栏；macOS 留交通灯 | frame 内 caption 不等于父 native 控件 | 桥接已做；真机 NOT-RUN | P1：关闭键/拖拽/恢复错误 | [src/client.js:347](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:347>)；[src/host/550c-routes.js:206](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:206>)；[src/runtime/38-550c.js:47](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/38-550c.js:47>) | 镜像父 metadata，验证颜色后临时覆盖并 disposer 恢复 | 真实 Windows/macOS、最大化/全屏交互待验 |
| resize/窄屏 | popup 只初次定位；min-width 640；粒子目标旧值 | 外 frame 自适应不代表内部重排 | 候选仍未验证 | P2：裁切/关闭键移出/粒子错位 | [src/show.js:270](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/show.js:270>)；[preview/ueg.html:1270](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1270>) | 不把外 frame inset 当内部修复 | 1440→600、1600×900→800×600、DPI/fullscreen 待测 |
| 静态资源路由 | 原 /ueg/ resolve；decode 在 try 外 | Nexus scoped 路由接真实 trust fence | 源级已适配；host 组合结果待父终录 | P0：清单外读取/路径绕过 | [src/host/550c-routes.js:57](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:57>)；[src/host/550c-routes.js:315](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:315>) | 固定 allowlist，原始编码/dot 段阻断，ancestor/leaf symlink 检查 | HEAD/Range/真实失败；原全局 /ueg/ 不挂载 |
| 安全信任边界 | capabilities 元数据不是进程隔离 | 同源 iframe 可读 parent storage；host 0.2.2-rc.1 静态/组合非实机 | 边界明确；真实客户端未验 | P0：误将 iframe 当权限沙箱 | [src/host/550c-routes.js:191](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:191>)；[src/host/550c-routes.js:236](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:236>) | CSP/固定资源/消息绑定/host trust；源码仍需受信任 | iframe 用于生命周期，不隔离恶意同源脚本/共享配额 |
| 只读版本检查 | 固定 npmmirror→npm；prerelease 词法比较 | Nexus 统一包管理组件 | 新只读接口已实现 | P1：版本误报/查询卡住 | [src/host/550c-routes.js:248](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:248>)；[src/host/550c-routes.js:273](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:273>) | semver 数字段比较，256KiB、6s deadline、禁止 redirect | 保留查新版/真实失败；不保证离线 latest |
| 原更新器不挂载 | POST drain body 后 spawn DSH CLI | 内嵌组件不得改装 standalone/profile | 源级明确封口 | P0：嵌入组件私自安装 | [lib/index.js:259](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:259>)；[scripts/build-550c.mjs:59](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:59>)；[src/host/550c-routes.js:353](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:353>) | 不执行原 host apply；移除客户端 apply；新 scoped apply 仅 409 nexus-managed | 原安装入口不运行；查版本仍在，升级由 Nexus 统一包完成 |
| 86 原文件/派生构建 | 86 tracked 原文件、原通知 | 构建逐文件校验 bytes/SHA-256 | 清单/约束已核；最终包待父验 | P1：原件改写/来源丢失 | [assets/550c-upstream/nexus-provenance.json:1](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/nexus-provenance.json:1>)；[scripts/build-550c.mjs:246](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:246>) | 原件不打补丁，factory/派生 UEG/变换清单分开产出 | 保留全部原件；最终 tgz 完整性与 hash 待父补 |
| 独立插件共存 | 全局/slot/存储/自动 hook 共享 | 禁用旧插件仅证明安装共存 | 安装共存；同启 NOT-RUN | P0：多个 owner、音频/遮罩冲突 | [docs/PLAN-550C-0.7.0.md:20](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/PLAN-550C-0.7.0.md:20>)；[src/client/550c-adapter.js:149](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:149>) | 保留安装和配置，实际同启前 owner 仲裁 | 不将禁用共存写成并行启用通过 |
| 验收真实性 | 原 verify 漂移；无 browser 可 exit 0 | 当前 GUI WCU_POLICY_DENIED，从未绕过 | 静态/组合/实机分层 | P0：mock/skip 冒充实机 | [scripts/verify.mjs:156](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/verify.mjs:156>)；[docs/PLAN-550C-0.7.0.md:9](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/PLAN-550C-0.7.0.md:9>) | 本任务不新增 GUI 通道；计数/hash 待父更新 | 桌面/首帧/视听/性能仍 still-unverified |

## 3. 完整上游功能库存与宿主依赖

### 3.1 主机、路由与首帧

- 原 [lib/index.js:486](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:486>) 导出 apply，以 webserver/index-inject 注入首帧/版本，webServer effect 注册只读 update、安装 apply、UEG 静态 prefix 三类路由。Nexus 只归档原 host，不挂载其 apply。
- 原首帧 [lib/index.js:329](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:329>) 为 parser-time 黑帧；按 off/UEG 选择；250ms 探测 native boot-card、12s 兜底，通过 first-frame.end 交接。Nexus 统一首帧，不加第二自动启动 hook。
- 原只读更新以固定 npmmirror latest→npm latest、每站 6s、缓存 5min 查询；安装器识别 profile/CLI，以固定 argv 执行 Node，180s timeout，返回 stdout/stderr 尾部 4000 chars 与重启提示。新接口仅保留只读检查及真实错误，限制 6s deadline / 256KiB，原 standalone 安装器不运行。
- 原 [lib/index.js:411](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:411>) 支持 HTML/JS/CSS/PNG/WAV/MP3；Nexus 固定资源映射、HEAD/Range/no-store、真实失败码。派生 UEG 缺失则失败，不回退未桥接原页。原两个 UEG_BOOT_SCRIPT/CSS 常量未使用，不列成运行功能。

### 3.2 550C 动画与退出

- [src/client.js:52](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:52>) 提供 off/simple/full、amber/green/cyan/white，默认 simple。首轮 simple 约 4s，full Web 约 14s/Desktop 约 17s；正常 played 回写实测，skip/watchdog 不写正常时长。
- 保留 47 无人机节点、弹窗、源码/终端、时间戳、CRC、地址/HUD/进度，以及授权/链路/隧道/隔离/重写/校验/武装/完成阶段。模拟命令只是文本，不是宿主执行。
- Shadow DOM、固定 overlay、点击/Esc、660ms 淡出、full 30s/simple 12s 看门狗、统一 finish/dispose 保留；适配将 CANCELLED 与真实错误分开，在原最终 disposal 发 done。
- [src/client.js:347](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:347>) 含平台/fullscreen、macOS 交通灯留白、Windows 原生栏透明及符号色/40px drag band。Nexus 镜像 metadata、临时覆盖父 caption 并可释放；不伪造 native 按钮，真机仍未验。

### 3.3 UEG、身份、二维码与语音

- [src/login-ueg.js:37](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login-ueg.js:37>) 与 [preview/ueg.html:1](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1>) 保留地球入场、五步验证、Welcome 粒子证件三幕，男/女/关闭配音、自动播放、Enter/点击推进、Esc。五步各男/女 WAV、印章/lockup PNG、点云/QR JS 全在资源库存。
- 可定制 name 与 en/post/level/issuer/valid/scope/bio 共 8 个字符串，头像中心裁 256px JPEG、质量 0.85。terminal 五步/TTS 分支保留，但正常配置白名单 off/ueg 使其不可由当前 UI 选择；不把死分支写成当前功能，也不擅删其来源。
- QR 本地文本生成、bitmatrix 序列化、图片 FileReader/多尺度 canvas/jsQR 识别，结果只进文本不导航。loader 与 source/origin 守卫的 QR/photo 桥已补；Unicode/版本上限及最终测试关系在矩阵/候选独立列出。
- 原 child 局部 skip 不收尽后续任务，父淡出后物理移除 iframe 是重要契约。Nexus 正常完成保留 fade，强制 dispose 即刻移除嵌套 frame，最后销毁外 realm。

### 3.4 BGM 与持久化

- [src/music.js:1](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:1>) 提供本地导入、magic/canPlay/finite 校验、8s 元数据 timeout、选曲/试听/重命名/两击删、enabled、volume 0..1（默认 0.6）、fade 300..4000ms（默认 1500ms）。无循环；WebAudio GainNode 与 element.volume 后备；开机自适应 fade、UEG 让位，不上传。
- 单曲/总库上限均为 BGM_CAP_BYTES = 3686 × 1024 = **3,774,464 bytes**。原字节 base64 写实际父 localStorage，与同源 DSH 共配额，无跨用户认证存储。
- BGM 原键前缀 dsh-550c-boot:bgm: 下为 index、data:&lt;id&gt;、current、enabled、volume、fade；login 与 voice/autoplay/photo/qr/qr-text/user/speed，以及 login-card 的 en/post/level/issuer/valid/scope/bio。Nexus 使用原键和真实宿主 storage，不迁移、不清空。
- 已补淡出切曲 owner、旧 ended/rejection guard、graph disconnect/close、boot fade 清理。并发导入/配额写失败/UI 成功提示候选不会因此自动消失。

### 3.5 设置、运行要求与信任

- 原页面外观/550C/UEG；boot 为 owner，skin 贡献行；一般设置 fallback、页面出现后迁移、版本检查与宣传行保留。当前以真实 React/ctx.slots 安装原组件并跟踪 disposer。
- 上游 [package.json:59](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/package.json:59>) 要求 Node >=20、DSH >=0.2.0-rc.1、React ^18.2 optional peer、dependencies={}，无 preinstall/install/postinstall/prepare；prepublishOnly extract/build/syntax。Nexus [package.json:59](<F:/dsh插件工作区/_work/nexus-550c-20261203/package.json:59>) 要求 Node >=22.19.0。manifest 不替代真实运行证据。
- 同源 iframe 用于 timer/audio/observer/嵌套页生命周期，不是权限沙箱；它可接触 parent storage。[src/host/550c-routes.js:236](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:236>) 的 CSP、固定资源、host trust 和 [src/runtime/38-550c.js:38](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/38-550c.js:38>) 消息绑定仍需完整边界验证。

## 4. 86 原文件、许可与可重放修补

[assets/550c-upstream/nexus-provenance.json:1](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/nexus-provenance.json:1>) 固定 repository/commit/version、fileCount=86、每文件 bytes/SHA-256。原件不含 .git/node_modules，新增元数据不算上游文件。[scripts/build-550c.mjs:246](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:246>) 构建时校验 86 文件/提交，漂移报错；本次文档任务没有重跑构建或逐二进制计算。

派生输出分开保存为 [lib/550c-engine.js](<F:/dsh插件工作区/_work/nexus-550c-20261203/lib/550c-engine.js>)、[assets/550c-upstream/nexus-ueg.html](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/nexus-ueg.html>)、[assets/550c-upstream/nexus-transforms.json](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/nexus-transforms.json>)。变换逐锚点计数断言、13 段组合后 Script 语法检查，漂移不跳过。完整原源码/资源/文档/工具/许可原件保留；修补在 factory/adapter/派生 HTML，不打补丁到原始 86 文件。

主包 [LICENSE:1](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/LICENSE:1>) 为 MIT，©2026 Ziyang Song；jsQR 为 Apache-2.0（Cosmo Wolfe），qrcode-generator 为 MIT（Kazuhiko Arase）。保留各自通知。Voidpocket 原稿独立许可、复制 DSH harness 的精确版本/许可链、Natural Earth 与媒体来源仍需外部证据；不以主包 MIT 宣称整条来源链已核验，不作侵权判断。

## 5. 九项确定缺陷与当前处理

D1..D6 有真实源码函数内存夹具输出；D7 为完整 bundle 静态门禁对照；D8 为 Number 算术可达集合检查；D9 为 host 实现与提交器声明/来源路径对照。功能优先级不转换成漏洞严重度。

| 编号 / 优先级 | 确定缺陷与触发 | 原始证据 | 已观察结果 | 当前适配 / 修复状态 | 结论边界 |
| --- | --- | --- | --- | --- | --- |
| D1 / P1 | body=null 时先标 splashPlayed 再 defer | [src/client.js:425](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:425>) | 真实源码内存夹具：splashPlayed=true，built=0，liveOverlay=null | [scripts/build-550c.mjs:117](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:117>) 在 played 前检查 body，去除延迟自动启动 | 分支已证；生产触达取决模块加载时机；首帧真机未测 |
| D2 / P1 | loadQrScript 只有调用，完整源码/bundle 无定义 | [src/login.js:204](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:204>)；[src/login.js:425](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:425>) | clean globals：识别失败：loadQrScript is not defined | [scripts/build-550c.mjs:167](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:167>) 补本地白名单 loader、失败/卸载清理 | 外部全局库可掩盖原缺陷；修补不等于相机扫码实机通过 |
| D3 / P1 | A 淡出时切 B，旧 timer stop 新 B | [src/music.js:594](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:594>)；[src/music.js:749](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:749>) | 前 owner=B、oldPaused=0、newPaused=0、fading=true；旧 680ms timer 后 owner=null、oldPaused=0、newPaused=1、revoke new-url | [scripts/build-550c.mjs:39](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:39>) 强制结束旧 owner；graph disconnect/close；旧事件 identity guard | 真实函数 + timer/audio 对象夹具；不是设备听感 |
| D4 / P1 | show.cancel 未关闭 activeWindows | [src/show.js:48](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/show.js:48>)；[src/show.js:288](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/show.js:288>) | 打开 sticky window 后 cancel，仍有 1 interval / 1 window | [src/runtime/38-550c.js:84](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/38-550c.js:84>) 外层 realm 销毁，适配器强制收口 | 原 cancel 算法仍保留；当前遏制靠 realm 销毁，真实回收指标待测 |
| D5 / P2 | 行号 codeLines 重复递增 | [src/enhance.js:301](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/enhance.js:301>)；[src/enhance.js:326](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/enhance.js:326>) | 两行 0001/00001000、0003/00001040，counter=4 | 原视觉源码保留，当前变换未专门修补计数 | 确定性装饰错误；不是已证提权或数据泄露 |
| D6 / P1 | prerelease 词法比较数字标识 | [lib/index.js:105](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:105>) | compareVersions('0.5.2-rc.10','0.5.2-rc.2')=-1，预期 +1 | [src/host/550c-routes.js:252](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:252>) 新只读检查按数值比较；原 host 不挂载 | 上游原函数归档保留；新接口最终测试由父补录 |
| D7 / P1 | verify 仍匹配旧 3MB 常量与 const finish | [scripts/verify.mjs:156](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/verify.mjs:156>)；[scripts/verify.mjs:182](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/verify.mjs:182>) | 两个旧正则在发布 bundle 均 false，旧 finish 锚缺失；静态错误分支先 exit 1 | 当前第三引擎测试与可重放构建接替；原 verifier 只归档 | 本审计未执行原 verify；这是静态门禁漂移证据 |
| D8 / P2 | Number LCG + Set 无可达集合耗尽边界 | [scripts/bake-land.mjs:97](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/bake-land.mjs:97>) | 16880 次见重复；prefix=6414、period=10466；85959 landCells 中仅 15376 可达，target=19000 永久循环 | 沿用已生成静态点云资源；原生成工具归档不调用 | 作者工具自影响；默认 9500 未证明挂死；非远程 DoS 结论 |
| D9 / P1 | submission 称无 network/fs/subprocess；--ref 来源混绑 | [scripts/make-submission.mjs:43](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/make-submission.mjs:43>)；[scripts/make-submission.mjs:85](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/make-submission.mjs:85>)；[scripts/make-submission.mjs:125](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/make-submission.mjs:125>) | host 实际有 network/fs/spawn；--ref 跳过 dirty guard，用当前 package 配任意 40hex | Nexus 独立 provenance、逐字节清单与变换清单；原 submission 不运行 | 披露/来源正确性缺陷；未证成攻击者信任边界利用 |

## 6. 候选证据、条件与排除项

| 候选 / 优先级 | 源码证据与机制 | 条件 / 排除条件 | 当前状态 | 下一项真实证据 |
| --- | --- | --- | --- | --- |
| QR 父子/大版本 / P1 | [src/login-ueg.js:57](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login-ueg.js:57>)；[preview/ueg.html:1373](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1373>)；[preview/ueg.html:1448](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1448>)：原页缺 QR 消费，21..57 上限 | 浏览器共享 storage 可掩盖 Desktop 代理差异；400 ASCII 可能超过上限 | loader/bridge 已补；全版本最终结论待父补 | clean realm 编解码、Desktop 自定义 QR 实扫 |
| Unicode converter / P1 | [preview/assets/qrcode-gen.js:743](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/assets/qrcode-gen.js:743>) charCodeAt & 0xff；UTF-8 converter 注册在 2258 附近但默认未选 | 外部 override 可掩盖；原 vendor 归档保持不动 | 历史候选保留；已有对应测试定义 | 最终派生编码路径与 actual jsQR 中文/emoji round-trip 输出 |
| AudioContext/旧 timer / P1 | [src/music.js:467](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:467>)；[src/music.js:646](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:646>) 原仅置空引用，未 disconnect/close；bootFadeTimer/stale play rejection 同族 | 重复试听/graph attach 失败才暴露资源积累；未测 UA 上限 | 构建变换已补 disconnect/close、identity guard 与 boot fade 清理 | 真实 context 数/播放停止/设备听感/GC 回落 |
| 并发导入 / P1 | [src/music.js:373](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:373>) await 前捕获 index；另一导入/删除/重命名可最后写覆盖 | 导入索引写失败已有 rollback，排除“完全无事务”泛化 | 未证修复；原 CRUD 保留 | 重叠导入、跨设置实例修改，索引/data 对账 |
| 写失败仍显成功 / P1 | [src/login.js:120](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:120>)；[src/login.js:427](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:427>)；[src/login.js:535](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:535>)；[src/music.js:927](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/music.js:927>) | quota 满或 setItem 抛错时 UI 可能与持久化分离；删除先删 data 再写 index | 源级候选；未运行新失败注入 | 抛错 storage、quota、重载后 UI/index/data 核对 |
| 开机偏好互斥 / P1 | [src/rows.js:22](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/rows.js:22>) 有单向 guard；[src/login.js:285](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:285>) 反向不对称 | README 串联/互斥冲突；Nexus 当前 start 优先 ueg | 保存原偏好；最终语义待父统一 | boot→UEG 与 UEG→boot 两序列，重启/预览一致性 |
| 热重启标记 / P1 | [src/client.js:813](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:813>) teardown 未 reset；[src/client.js:836](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/client.js:836>) apply 提前 return | 若 Cordis 重启整页换 realm 则不触发同窗分支 | 适配器已 reset 标记/释放 slots；完整客户端启停未测 | 真实 host 同窗 disable/enable/unload 与多次预览 |
| 长字段/大图 / P1 | [src/login.js:205](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:205>)；[src/login.js:504](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login.js:504>)；[src/login-ueg.js:37](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/login-ueg.js:37>) | 身份无总长预算可请求 431；图片源 bytes/pixels 无预算，末次可能 native-size canvas；未压测 | 错误桥/watchdog 已加；输入预算仍候选 | 有界大图、长中文、错误页退出、主线程/峰值内存 |
| UEG skip 后续工作 / P1 | [preview/ueg.html:1283](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1283>)；[preview/ueg.html:1315](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1315>)；[preview/ueg.html:1556](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1556>) | 原 skip 部分取消；仅 hide 后 act2/timer 可继续；原父 700ms remove 有缓解 | 派生 dispose/外 realm 销毁已适配；不称原生产必泄漏 | 每一幕早退、重复 done、真实 realm 回收 |
| resize / P2 | [src/show.js:270](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/src/show.js:270>)；[preview/ueg.html:1270](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/preview/ueg.html:1270>) | popup 初次定位；canvas 改尺寸未重建文字目标/finaleSeeds，origin.cy/r 可能旧值 | 保留未测候选 | 窄屏、缩放、DPI、多屏、最大化/全屏 |
| 原安装 POST 信任 / P0 | [lib/index.js:204](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:204>)；[lib/index.js:259](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:259>)；[lib/index.js:523](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:523>) | 插件无 auth/Origin/CSRF/body cap/singleflight；实际 webServer 包装和 CLI 锁当时未审 | Nexus 不挂载原 installer；原安全严重度 remains needs-validation | 若未来再启 installer，先核真实 host 请求与安装锁边界 |
| 原异常/子进程 / P1 | [lib/index.js:413](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:413>) decode 在 try 外；[lib/index.js:293](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:293>) child.kill 不保证树/等待 close | 原请求/进程后果依赖 host 异常包装，未运行安装链 | 新路由无任意文件 decode/installer subprocess | 原独立插件若继续使用，另做 host 生命周期验证 |
| 许可来源链 / P1 | [CREDITS.md:37](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/CREDITS.md:37>) 原稿 Voidpocket；[scripts/harness/render-rows.mjs:1](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/scripts/harness/render-rows.mjs:1>) 自称拷 DSH webserver | 主包 MIT 明确；原稿独立许可、复制 harness 版本/NOTICE 与素材授权未外查 | 保留原通知；不宣称整链核验 | 发布前核原稿许可、复制代码版本许可及素材记录 |

### 安全排除依据与剩余边界

- 当前 source→sink 未证成 XSS：静态 HTML 模板、用户值 React/textContent、图片 CSSOM/JPEG、QR 仅文本；不凭 innerHTML/SVG 关键词报漏洞。
- 原 [lib/index.js:419](<F:/dsh插件工作区/_refs/dsh-550c-boot-20261203/lib/index.js:419>) resolve(base)+separator 守卫排除直接路径逃逸；symlink 写入口未建立。新资源路由另以固定 manifest、原始路径校验和 openRegular 约束，真实文件系统/host 组合结果另录。
- 原 spawn 为固定 Node/CLI/argv、不经 shell，未发现请求参数命令注入链。更新 registry URL 固定、tarball 仅返回数据，未证成 SSRF。安装 auth/Origin/body-limit/并发/子进程清理依赖真实 host，是独立候选；原安装器在 Nexus 路径不挂载。
- postMessage 星号独立不足以证明外泄：固定同源 frame/source 检查且没有外域导航链。新外层 source/origin/ns/v/nonce 与内层 source/origin 都需成立；opaque scheme 的 origin/浏览器行为需真 Desktop 验证。
- 未发现硬编码秘密、真实凭证或认证 token。模拟身份/随机 ID/无人机术语不是实际权限系统。capabilities 元数据不是进程隔离，同源 iframe/shared storage 不是跨租户边界。
- 新路由接实际 Nexus trust fence；缺失/抛错/否定 trust、路径异常或缺资源必须显式失败。源码可读，真实 host 请求围栏最终组合日志由父会话补录，不能扩大为完整真实客户端验收。

## 7. 原验收工具与文档的证据质量

- 原 harness 为浅 DOM/text/style/截图，React useEffect/setter、部分 ctx lifecycle 是 no-op；原 run 无 browser 可 exit 0、spawnSync 忽略 status/error 且缺 timeout。这些不证明真实 React 卸载、UEG 全流程、native 标题栏或安装链。
- 原 verify 有 D7 漂移；部分 CDP/probe 无断言或忽略 exceptionDetails，macOS 只有模拟 dataset。原文档 case 数/build 副作用/时长 TODO 与 README 串联/互斥口径漂移，退出码要结合覆盖范围解释。
- dev 固定本机路径/端口/浏览器路径，boolean 参数 i+=2 可吞邻 key。独立 overwrite-console 原型未接插件，其 render(t)“纯”叙述与 row.in 单向缓存/restart 不清冲突；不伪装成生产漏洞或产品验收。
- 当前 [test/550c-engine.test.mjs:273](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-engine.test.mjs:273>) 定义 actual vendored jsQR 中文/emoji、大 payload、40 版本 round-trip；[test/550c-routes.test.mjs:245](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-routes.test.mjs:245>) 覆盖有界只读版本查询。标题/定义、真实运行与真实客户端验收分层记录，计数以父最终日志为准。

## 8. still-unverified：必须独立保留的真实验收边界

| still-unverified 项目 | 当前证据 | 尚缺真实观测 | 验收条件 / 记录项 |
| --- | --- | --- | --- |
| 真实桌面完整客户端 | 已安装 host 0.2.2-rc.1 的真实服务组合；真实 Edge 隔离页显示 550C/UEG 并自然退出/skip | 当前真实 DSH Web/Electron 完整客户端、React 设置挂载、native window | 三引擎选择、550C/UEG 全幕、正常结束/skip/error、主 UI 恢复 |
| 首帧闪烁/黑屏 | ready/body/dispose 源码与组合场景 | 冷启动录屏/逐帧截图及真实加载时序 | 记录 HTML 首帧→ready→撤罩、透明栏；终帧截图不足 |
| CPU / GPU / memory | 未采集真实数值 | 空闲基线、播放峰值/时长、结束回落、重复预览趋势 | 同设备/分辨率条件的 CPU、GPU、主/renderer 内存，标清采样窗 |
| resize / DPI / fullscreen | 外 frame 自适应；内部布局候选 | 1440→600、1600×900→800×600、高 DPI、多屏迁移 | 无裁切关闭键/拖拽区；粒子落点一致；退出样式恢复 |
| 音频视听/自动播放 | 原媒体/API 保留，BGM 源级修补 | 耳机/扬声器、音量曲线、口播节奏、自动播放限制 | 男/女/关闭、音量/fade、切曲、skip/disable 无残音；失败显示真实原因 |
| 启停/卸载/多次预览 | slot/timer/frame 组合场景 | 真实 host enable/disable、热载与卸载、长轮次预览 | frame/listener/slot/style/audio/对象 URL 回归基线；原偏好保留 |
| Desktop storage / 扫码 | 真实父对象交接与 QR/photo 守卫 | 真实代理、clean realm、头像与中文/emoji/400 ASCII 扫码 | 重启持久化一致；扫出原文；图像处理不出现卡死 |
| 原生标题栏 | metadata/caption disposer 桥 | Windows 透明栏/拖动/关闭；macOS 交通灯真机 | 正常/全屏/退出/出错均可交互，颜色/背景恢复 |
| 独立插件并行启用 | 禁用状态保留安装配置 | 独立 boot/skin 与 Nexus 同启 owner 仲裁 | 显式唯一首帧/遮罩/页面/音频 owner，无全局/路由/存储争用 |
| 当前 GUI lane | 当前宿主 55093 返回 WCU_POLICY_DENIED，未绕过；独立 fixture 经允许的浏览器 lane 已验证三场景 | 当前宿主 lane 可用后做完整 Desktop 验收 | 不经 shell/desktop/其他通道绕过；隔离 fixture 证据与当前 GUI 分开 |
| 真实 profile 安装/升级/回滚 | 父主流程管理；本文档任务未执行 | 最终包、目标 profile、备份、官方安装与回滚 | 父补包 hash、实际安装/启用/禁用/卸载/回滚证据 |

## 9. 验证记录与父会话最终补录项

| 证据项 | 当前可引用范围 | 结果 / 待补录 |
| --- | --- | --- |
| 上游工作树 | 完成时 HEAD/status 各 exit 0，status 空，无源码改动 | df7d202f62088897f476961ef87f408fb525b1ac；本次只新增本文档 |
| 上游 bundle 一致性 | 全部 5199 行 OPS 分页；按上游构建配方归一 CRLF+trimEnd | 源码组合与 lib/client.js 均 256509 chars，相等；未执行 build |
| 上游分支夹具 | D1..D6 真实函数配 mock DOM/timer/audio；D7..D9 静态/精确算术 | 不是浏览器、音频设备或完整 host 实机 PoC |
| 当前测试定义 | [test/550c-engine.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-engine.test.mjs>)；[test/550c-routes.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-routes.test.mjs>)；[test/550c-runtime.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-runtime.test.mjs>)；[test/550c-client.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-client.test.mjs>) | 最终 npm test：149 tests，148 pass，0 fail，1 skipped（Windows 文件符号链接权限）；33793.8135 ms；包括真实 npm pack→解包→build 与二次 prepack |
| 真实 host 0.2.2-rc.1 | 实际已安装 Cordis/WebServer/Connection；Node 24.21.0；独立 home/profile；不是 fake Context | scripts/verify-host-550c.mjs 与 test/host-550c.test.mjs，406.5161ms，1 pass / 0 fail；含鉴权、index、资源/Range、四种选择保存、dispose/reapply 五组 |
| 构建/包/安装 | Nexus 0.7.0；86 原件 provenance/变换元数据存在 | build 完成；inline 64778 B / 65536 B 预算；86 原件共 4046191 B；归档 2842664 B。精确源码哈希在 VERIFY-550C-0.7.0.json；包自身 hash 与后续安装/回滚写包外 0.7.0-delivery.json，避免自引用 |
| 真实 Edge 隔离浏览器 | 1258×809；550C 自然完成、UEG 自然完成、重复 UEG 后 Nexus skip；均 failed=false、pageErrors=[]、退场 frames=0 | BROWSER-EVIDENCE-550C-0.7.0.json；原始截图与 ready/done/revealed 时间分开记录；不是完整 Desktop/音频/性能验收 |
| 文档校验 | 调用 md-format-fixer；写后 OPS 完整读回六类检查与矩阵列数 | 结果在交付回执记录；写入范围仅此兼容文档 |

## 10. 移交结论

Nexus 当前把 550C 接为第三个按需完整引擎：不额外自动启动、不删减动画/UEG/BGM/照片/二维码/配音/设置；补 QR 加载/父子桥、BGM 所有权与 realm 生命周期；查版本只读，原 standalone 安装器不挂载；86 上游原件/通知保留，派生变换可追踪。未修补的装饰计数/作者工具边缘条件，以及存储并发/失败、真实 resize 仍按表保留。

禁用独立插件的安装共存和并行启用属于不同证据。只有完成所有权仲裁与真实启停验证后，才可宣称旧 boot/skin 与 Nexus 同启兼容。host 0.2.2-rc.1 静态/组合、源级修补、mock 分支与真实客户端四者不混写；WCU_POLICY_DENIED 从未绕过；完整桌面、首帧闪烁、CPU/GPU/memory、resize、音视频观感、启停卸载仍为 still-unverified。最终测试计数已补录；包自身 hash、安装/回滚与重启后的完整实机结论继续分层记录在包外交付回执，未执行项目仍为未验证。
