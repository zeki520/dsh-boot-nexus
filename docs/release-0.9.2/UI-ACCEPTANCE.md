# dsh-boot-nexus 0.9.2 UI 审计与验收

记录日期：2026-12-07。基线为 v0.9.1（ae0444203783a627a819f235756a1b75dcbee85d），对象为独立候选工作树；旧 0.6.2 目录不参与结论。源码链接相对于本候选仓库。

## 结论与证据口径

已完成八个设置分区、统一配置注册表、Suite 映射、550C 编辑器接入、媒体探测、屏保退出及身份卡数据流的静态审查，以及隔离夹具上的真实 React/Edge 回归。四个 P2 问题均已采用最小改动处理；另记录一个待定因的 P3 资源残留观察。

- **真实浏览器夹具实测**：真实 React、ReactDOM、Edge，运行真实客户端和 550C 产物；配置、素材及预览桥为合成夹具。用于判断组件交互、浏览器解码和 DOM 行为。
- **VM / 隔离 Host 回归**：用于判断状态机、配置透传和路由条件，不等同于用户当前宿主的可见效果。
- **静态审查**：依据源码及调用链判断机制；未执行分支不标记通过。
- **当前宿主 UI 未验证**：后台浏览器访问配置的宿主地址时返回 `WCU_POLICY_DENIED: this address belongs to the DSH host.`。未换地址或使用桌面继续操作，未读取私人配置、素材或身份数据。

本次没有证据支持 P0/P1 UI 阻断项；这不是全场景、全宿主或完整 WCAG AA 认证。

## 问题记录与最小处理

| 编号 / 分级 | 触发条件与原始证据 | 源码位置 | 最小修复与当前状态 |
| --- | --- | --- | --- |
| UI-01 / P2 | 选择“点击后播放”，片头仍自动启动，点击只是提前进入主界面；文案承诺了等待点击播放。 | [客户端](../../src/client/index.js#L2109)、[点击分支](../../src/runtime/50-boot.js#L640) | 保留既有行为，改为“进入主界面的方式 / 点击画面提前进入”，说明片头始终自动播放。真实浏览器读到新文案；auto/click 值保留。 |
| UI-02 / P2 | “显示跳过提示”和延迟可编辑，画面却没有文字。舞台元素 display:none，hint 只设置属性和焦点；已有静默启动意图。 | [提示控件](../../src/client/index.js#L2116)、[舞台](../../src/runtime/40-stage.js#L67)、[样式](../../src/host/css.js#L23) | 保留字段和值，禁用两个控件并解释静默期间不显示提示、延迟暂不生效。真实浏览器 disabled=true，原值 true/12000 未改；没有增加画面文字。 |
| UI-03 / P2 | 勾选“需要人工确认”或取消“允许跳过”，Suite shell 展开配置后再次硬编码 false/true，覆盖设置。 | [客户端](../../src/client/index.js#L2134)、[Suite shell](../../src/host/suite-shell.js#L14) | 移除两个硬编码，保留 shell 必需 enabled/mode；最终源码已复核。专项回归检查 true/false 到达 frame globals；完整 Suite 体验待当前宿主验收。 |
| UI-04 / P2 | UTC+8 的 00:00–07:59 仍沿用前一天，08:00 才重置，与本地日期说明不符。 | [每日频率](../../src/runtime/50-boot.js#L129) | 改用 getFullYear/getMonth/getDate；最终源码已复核。专项 VM 回归覆盖上海 23:59→00:01、08:01 同日不重复；当前宿主跨日未运行。 |
| UI-05 / P3，待定因 | 两版夹具 20 轮进入素材库、取消请求、结束预览后，CDP 总节点均 +240；静置 1500ms 和强制 GC 后保留，活 DOM 和监听器无增量。 | [媒体取消](../../src/client/index.js#L1011)、[运行时释放](../../src/runtime/50-boot.js#L553) | 未定位 retaining path。建议生产 React、无路由拦截及 heap retaining tree 对照。当前证据不足以定性产品内存泄漏，也不作“零残留”结论。 |

UI-01/02 补丁只涉及文字、disabled 与说明，不删除配置键、不重构布局、不增加交互模式。UI-03/04 由核心负责人处理，本文核对最终源码及回归条件。

## 配置与交互覆盖

[统一字段真源](../../src/shared/config-schema.js#L15) 含 47 条描述；审查类型、范围、枚举、依赖条件和默认值生成。“模块覆盖”指入口、映射、保存/预览及生命周期边界，不表示穷举每个字段的取值组合。

| 分区 / 系统 | 已检查内容与证据 | 剩余覆盖缺口 |
| --- | --- | --- |
| 总览与配置管理 | 八分区、启用、搜索、读取、撤销、校验、保存、临时预览；保存基线/rebase、导入导出限制及错误定位静态审查。浏览器确认临时预览不写 Host。 | 当前宿主磁盘保存、外部修改竞态、profile 重载。 |
| 播放与编排 | 频率、触发、选择规则、Suite 幕次时长、人工确认/跳过；静态映射及专项运行时条件。 | 当前宿主各片头接管、跨日及有声 autoplay。 |
| 视觉与动效 | 不透明主题、容器断点、44px 控件、焦点恢复、200% 字号、禁用状态。 | 系统高对比、屏幕阅读器、OS DPI、GPU。 |
| 音频与曲库 | 真实浏览器 WAV/codec/Blob/Storage；音量、静音、曲库、所有权锁、撤销及清理静态审查。 | 实际扬声器、设备切换、跨浏览器 autoplay。 |
| 身份与品牌 | 5MiB/16MP、真实 256 JPEG 裁切、超限/失败/过时读取取消；二维码超时/切页/卸载/迟到结果及无持久化。 | 摄像头、私人照片及个人二维码均未读取。 |
| 素材库 | 可见探测、并发 2、离区取消、8 秒超时、同源路由、缩略图上限；20 轮观测 40 条请求。 | 真实大视频、硬件解码、长期库存。 |
| 屏保与壁纸 | 屏保退出和 ambient 回归；轮换、交互退出、活动监听、壁纸恢复与 dispose 静态审查。 | 真实空闲、锁屏/唤醒、多显示器、桌面合成。 |
| 高级、550C 与 Host | 诊断、导入导出；550C iframe nonce/origin/source、超时、owner/HMR/卸载清理。 | 当前宿主安装到重启的可见演出；性能预览桥未启动真实渲染器。 |

### 视觉证据

[窄卡深色截图](../screenshots/nexus-studio-task3-narrow.png) 仅使用合成夹具，不含个人照片或真实素材路径。SHA-256：`f3e522303cd94b23bd1c9de8107511b55e6b593881088ff2de7c0675b1704e95`。

浏览器断言检查容器宽度 1180/820/390/280 CSS px 及 200% 字体；截图为 560×1133 像素。容器宽度、截图像素及设备物理 DPI 不互相替代。

## 独立回归结果与复现

在候选仓库根目录执行，使用统一夹具已有依赖，未安装或修改全局依赖。

```bash
node --check src/client/index.js
node --test test/studio-ui-browser.test.mjs
node --test test/studio-music-browser.test.mjs test/studio-codec-browser.test.mjs test/studio-rollback-base.browser.test.mjs test/550c-client.test.mjs test/playback-preview.test.mjs test/saver-exit-runtime.test.mjs test/ambient-runtime.test.mjs
```

- 语法检查 exit 0。
- 最小 UI 补丁后，真实 React/Edge 4/4 通过、0 失败、0 跳过，8651.583ms。覆盖导航、主题、触控、响应式、焦点、媒体探测取消、二维码生命周期及照片解码裁切。
- 扩展媒体/codec/撤销/550C/预览/屏保/ambient 65/65 通过、0 失败、0 跳过，10478.9292ms。此组在核心修改前执行；修改后的全量结果由发布总验收承接，本文不冒充独立重跑。
- [0.9.2 专项回归](../../test/release-092-regressions.test.mjs#L9) 的透传、本地日期与 reapply 条件已审查；执行结果引用核心负责人记录，非本审计独立重跑。

依赖未安装时，依据 [夹具 package](../../test/helpers/unified-card/package.json) 的声明配置依赖，或将 NODE_PATH 指向已有同版本依赖根。测试用独立 loopback Host，不使用用户 profile 或私人媒体。

## 同条件夹具测量

无头 Edge 158.0.4370.61、React/ReactDOM 18.3.1 development、Playwright 1.58.2；viewport 1440×1050、zh-CN、reducedMotion=reduce。相同默认配置、六条合成图片记录；请求挂起后随离区取消，不解码真实视频。每版时序取七个 fresh context。

`firstCardPaintMs` 是发现页签后等待两次 requestAnimationFrame 的就绪代理，不是浏览器 FCP/LCP，也不是宿主片头启动耗时。未交错运行或控制系统负载。

| 时序指标 / ms | v0.9.1 基线复测 | 0.9.2 候选 |
| --- | --- | --- |
| 可见卡片代理中位数 | 149.8 | 121.4 |
| 可见卡片代理最小–最大 | 143.2–377.8 | 118.1–216.2 |
| 编辑器就绪观察中位数 | 193.2 | 155.9 |
| 首样本可见卡片代理 | 377.8 | 216.2 |

较早一次相同基线有效运行的中位数为 120.9ms，说明负载/缓存/顺序足以造成明显波动。不将本表差值解释为性能提升，不作百分比加速承诺。

资源流程：热身后进行 20 轮“进入素材库→挂起两个请求→离区确认 requestfailed→预览→发送预览结束”。每个 snapshot 调 HeapProfiler.collectGarbage；循环结束额外静置 1500ms、双 RAF、再次 GC，卸载后再静置 1500ms 和 GC。

| 资源指标 | v0.9.1 热身后 → 20 轮静置 GC 后 | 0.9.2 热身后 → 20 轮静置 GC 后 |
| --- | --- | --- |
| CDP documents | 1 → 1 | 1 → 1 |
| 活 DOM | 1248 → 1248 | 1251 → 1251 |
| CDP 总节点 | 3107 → 3347（+240） | 3114 → 3354（+240） |
| CDP JS 监听器 | 358 → 358 | 358 → 358 |
| V8 used heap / bytes | 7353252 → 7726376（+373124） | 7366012 → 7731404（+365392） |
| 活 video/audio/iframe/canvas | 0 → 0 | 0 → 0 |
| 轮内媒体请求 / 结束预览桥调用 | 40 / 20 | 40 / 20 |
| Host 写入 / 页面错误 | 0 / 0 | 0 / 0 |
| 卸载静置 GC 后活 DOM / 卡片 / 探测容器 | 18 / 0 / 0 | 18 / 0 / 0 |
| 卸载静置 GC 后 CDP 总节点 / heap bytes | 3345 / 4964392 | 3352 / 4966852 |

循环结束立即 GC 的 heap 为 7726316/7731344 bytes；静置变化很小，总节点未下降。活 DOM 稳定只证明该夹具无可见节点与监听器增量，不证明全部 native/堆引用已回收。

复现以 [真实 React 夹具](../../scripts/verify-unified-card.mjs#L56) 提供客户端与 550C 工厂；拦截 config 加入 CONFIG_SCHEMA/DEFAULTS，assets 返回六条合成记录。按上述流程，用 CDP Memory.getDOMCounters、Runtime.getHeapUsage 取值。完整脚本、两版 JSON 及前后截图保存在工作区私有审计证据目录，未混入发布包。

## 真实宿主剩余缺口

1. 当前宿主注入、交接、真实设置落盘及重启读取。
2. 三类片头的真实演出、重复渲染器预览、屏保空闲/唤醒、有声输出。
3. CPU/GPU、硬件视频解码内存、系统音频、OS DPI、屏幕阅读器及跨浏览器组合。
4. 生产 React retaining path 对照，定位 P3 CDP 节点残留。

宿主浏览器访问受工具地址策略限制是本次具体缺口；隔离夹具和源码证据不替代这些真实宿主结论。

## 曲库跨标签 CAS / ABA 补充复核

本轮按发布负责人要求重新核对历史 Q-MUSIC-CAS-RESIDUAL-01。历史 [审计记录](../SECURITY_REVIEW.md#L184) 的三例是：最后比较后 B.index 被覆盖并遭补偿删除、ownership getter 后 B.current 被恢复逻辑覆盖、同字节 ABA 的 data 被误删。该记录引用的旧 adapter SHA-256 为 `9c02f4c2d59dd68bee3aae2747dcfcc0da78b7f872094542df5cac1c09b2c5bf`，不应把其源码行号或缺陷状态直接套到当前文件。

当前候选与 v0.9.1 工作树的 [adapter](../../src/client/550c-adapter.js) 完全同字节，SHA-256 均为 `59b4315171bb0f1321eb9bd09e6d32396e0547255dc1c7a0a31fdd647f62250d`（44049 bytes）。现有协议使用独立 owned-v2 命名空间、共同 WebLock、单 state 提交及递增 revision；它们不是本次 0.9.2 新增修复。

关键防护位置：

- [命名空间与 legacy 合并](../../src/client/550c-adapter.js#L11)：新 payload/state 不写 legacy 音乐键；legacy 偏好按 base 匹配读入。
- [提交与共同锁](../../src/client/550c-adapter.js#L90)：revision 递增，state set 后读回；所有协作变更使用同一个 WebLock，没有 Web Locks 则停止变更。
- [payload 发布](../../src/client/550c-adapter.js#L119)：先写 payload、后发布 state；unknown 结果不盲目补偿，未引用且字节仍匹配时才清理。
- [条件回滚](../../src/client/550c-adapter.js#L276)：锁内检查 expectedRevision；[收据](../../src/client/550c-adapter.js#L293) 含深冻结的锁内 before 快照；[UI 补偿](../../src/client/index.js#L1506) 只使用 receipt.before 和 revision。

本次独立执行以下定向命令，exit 0，9/9 通过、0 失败、0 跳过，6764.6245ms；这些测试与前文组存在重叠，不累加成新的总用例数。

```bash
node --test --test-name-pattern='residual CAS|owned revision|real Storage UI host rejection|lock-held before snapshot' test/550c-music-cancel.test.mjs test/studio-music-browser.test.mjs test/studio-rollback-base.browser.test.mjs
```

[纯内存注入三例](../../test/550c-music-cancel.test.mjs#L218) 验证当前 v2 提交边界下 B 的 legacy 数据被保留；[revision/ABA](../../test/550c-music-cancel.test.mjs#L416) 验证 A→B→可选同字节 A 后，A 的旧 revision 回滚报冲突；[真实 Storage](../../test/studio-music-browser.test.mjs#L186) 验证 Host409 时 B 的完整字节保留；[锁内 before](../../test/studio-rollback-base.browser.test.mjs#L15) 验证先排队 B 后排队 A 时，失败恢复使用实际锁内 B 快照。

证据边界：浏览器 B 是同页第二 factory 实例，使用真实 Storage 与同源 WebLocks，并非独立 renderer 双标签压力实测；纯内存 setter/getter 注入也不等于任意真实交错。当前未复现协作 v2 协议下的数据丢失。绕过共同锁直接改 owned-v2 state、重置 revision 或非协作 legacy 写者的任意最后读写窗口，仍无通用原子性保证。局部增加 get/compare 不会把 localStorage 变成事务存储。

最小本轮处理是保留历史事实并补充当前协议、指纹、针对性结果与上述限制；未修改 adapter。扩大保证到任意写者，需要单写者协调或事务存储的独立工程及真实多标签回归。

