# v0.9.2 唯一问题账本

记录日期：2026-12-07。计数单位是同一根因，不是发现者数量、测试数或修改文件数。UI-03/04 分别映射 N092-P2-01/02，不重复计数。

## 统计口径

| 类别 | P0 | P1 | P2 | P3 | 状态 |
| --- | --- | --- | --- | --- | --- |
| 本轮确认并修复的既有产品问题 | 0 | 0 | 6 | 0 | 6 项已修并有定向验证；最新全套 529 pass / 0 fail / 1 skip |
| 本轮确认并修复的既有工程问题 | 0 | 0 | 1 | 1 | workflow 与测试接入均已定向验证 |
| 本轮确认的分发工程问题，基线分类待定 | 0 | 0 | 1 | 0 | N092-P2-08 源码已补全文；r3 prepack pending |
| 本轮确认合计 | 0 | 0 | 8 | 1 | 9 个唯一 ID：产品 P2 6、工程 P2 2、工程 P3 1；不是全场景零风险证明 |
| 历史 CAS/ABA 记录 | — | — | 历史 P2，不计当前 confirmed | — | 当前 owned-v2 未复现，独立 9/9 通过 |
| 开发夹具残留观察 | — | — | — | P3 观察 1，不计 confirmed | retaining path 待定因 |

正式 GUI、双轨回滚和全部媒体来源证据缺口是验收门禁，不计产品缺陷；已实证的包内 BSD 全文缺失单列工程 P2 N092-P2-08。基线 CRLF 是工具解释，不计 P3。当前 confirmed 产品 P0/P1 未见，覆盖边界不因此消失。原 8 项为基线既有问题、本轮发现并处理；N092-P2-08 只确认于 r2 包，基线已有或本轮引入尚待核实，不强写全部 9 项为历史问题。已审查范围尚未确认本轮代码改动造成的运行退化或宿主上游缺陷。

## 本轮确认并修复的既有产品问题

| 唯一 ID / 级别 | before → after 位置 | 触发与影响 | 修复和证据 | 状态 |
| --- | --- | --- | --- | --- |
| N092-P2-01 / P2（UI-03） | [Suite shell:18](../../src/host/suite-shell.js#L18)；原 config 展开后覆盖两个布尔值 | 用户保存 requireInteraction=true/allowSkip=false，到 iframe 被反转 | 删除两个硬编码，保留 shell 必需 enabled/mode；[回归:9](../../test/release-092-regressions.test.mjs#L9) false!==true RED→GREEN；前三核心+真实 rc.5/Suite 确认 9/9 | 已修、定向通过 |
| N092-P2-02 / P2（UI-04） | [daily:130](../../src/runtime/50-boot.js#L130)；toISOString UTC→有效本地 Y-M-D | 上海午夜漏播、08:00 同日重播 | [回归:21](../../test/release-092-regressions.test.mjs#L21) 23:59→00:01 新日、08:01 同日不重播；revealed≠arming RED→GREEN | 已修、定向通过 |
| N092-P2-03 / P2 | [Host apply:103](../../src/index.js#L103)；原 module 47–52→每次 apply 103–109 | 同进程 reapply 复用 session 导致 session 模式跳过；令牌跨 generation 复用 | 每次 apply 新 session/media/Suite/550C token/nonce；[回归:49](../../test/release-092-regressions.test.mjs#L49) RED 同 session→GREEN；旧 Suite=404/媒体=403/550C=404，新三类均 200 | 已修、真实接口通过 |
| N092-P2-04 / P2 | [Suite onError:390](../../src/runtime/50-boot.js#L390)；finishActs→machine.send fail | iframe 超时/加载错误误记 session/day 成功，阻止本周期重试 | [四 case:85](../../test/release-092-regressions.test.mjs#L85) session/daily×timeout/frame-error，RED 4/4 failed→GREEN 4/4；联合运行时/owner 27/27，508.6268ms；复核 21/21 和 4/4 通过 | 已修、定向及最新全套通过；重包另验 |
| N092-P2-05 / P2（UI-01） | [触发字段:2109](../../src/client/index.js#L2109)、[实际分支:640](../../src/runtime/50-boot.js#L640) | “点击后播放”实际为自动播放、点击提前进入主界面，用户预期错误 | 改为“进入主界面的方式/点击画面提前进入”，保留 auto/click 数据；真实 React/Edge 4/4 包含新文案 | 已修、浏览器通过 |
| N092-P2-06 / P2（UI-02） | [提示控件:2116](../../src/client/index.js#L2116)、[舞台:67](../../src/runtime/40-stage.js#L67)、[样式:23](../../src/host/css.js#L23) | 静默启动画面本就隐藏提示，但控件/延迟可编辑，配置与效果不符 | 保留值和 schema，禁用控件并解释静默模式；真实浏览器 disabled=true、原值 true/12000 不变 | 已修、浏览器通过 |

## 工程项

| 唯一 ID / 级别 | before → after 位置 | 触发/影响与处理 | 验证 / 状态 |
| --- | --- | --- | --- |
| N092-P2-07 / P2，发布完整性 | [workflow](../../.github/workflows/release-asset.yml)；旧 tag 默认 v0.6.2、旧 upload --clobber、裸 ref | 备用流程可能打错包/覆盖已发字节；同名 branch 优先可使相同 version 的错误字节附于 tag Release。改 required 精确 SemVer、refs/tags 显式引用、package.version/既有 Release 对齐、同名资产停止、无 clobber；env 传 tag 降低 shell 插值耦合 | 属同一个发布完整性根因；不另计命令注入漏洞。精确 tag 15/15、真实 shell step mock-gh 8/8 通过；本轮仍计划手工上传经实装同一字节 |
| N092-P2-08 / P2，分发许可全文 | r2 包中鲸鱼娘仅有 [NOTICE](../../assets/suite/templates/whale-girl-scan/NOTICE.md) 的来源声明，未携带适用 BSD 版权/条件/免责声明全文；[补入全文](../../assets/suite/templates/whale-girl-scan/UPSTREAM-LICENSE.NativeDog1.txt)与[署名:7](../../CREDITS.md#L7) | 独立 r2 检查遍历 462 regular 成员、完整读取 269 文本/代码/文档/嵌套 gzip，版权、三 BSD 条件、免责声明首尾共 6 标记均为 0。仅新增固定上游全文与最小引用，不改原 NOTICE、媒体或业务代码。该缺失确认为工程问题，基线已有/本轮引入待定 | 新文件 1851 bytes，SHA-256 330e0020133703d282220551e8d831c7efb8f09fe8f9c6cff942d098b1185072，Git blob 42e61dc0151ad38253be77d731771ccc1d1d9391，与固定上游精确相等。源码已补；r3 prepack pending，待最终包逐字/6 标记及实装验证，不视为整个媒体门禁已闭 |
| N092-P3-01 / P3，验证设施 | [Host 路径:24](../../test/host-550c.test.mjs#L24)、[Suite fixture:11](../../test/suite.test.mjs#L11) | 旧 rc.1 路径/外部 Suite 与缺浏览器依赖造成起始 15 fail/8 skip。改实际宿主输入、隔离 HOME、vendored findSuitePackage、显式同模板 plan，复用版本已确认的现有夹具依赖（无锁） | 七项 Suite skip 已执行，Suite 13 pass/联合 19 pass；最终全套 530 项：529 pass/0 fail/1 Windows symlink skip，39320.0846ms。已修且验证 |

## 历史证据校准与观察

| ID | 原记录与当前指纹 | 本轮结果 / 覆盖边界 | 统计处理 |
| --- | --- | --- | --- |
| HIST-CAS-01，历史 P2 | [历史说明:40](../../CHANGELOG.md#L40) 基于旧 adapter SHA-256 9c02f4c2d59dd68bee3aae2747dcfcc0da78b7f872094542df5cac1c09b2c5bf；v0.9.1 与候选当前 owned-v2 均为 44049 bytes/678 行，SHA-256 59b4315171bb0f1321eb9bd09e6d32396e0547255dc1c7a0a31fdd647f62250d | namespace+共同 WebLock+revision/receipt.before 已存在；独立 residual CAS/owned revision/真实 Storage Host409/锁内 before 定向 9/9，0 skip，6764.6245ms，未复现当前协作 v2 数据丢失。真实 Storage 为同页第二 factory；非协作 writer/清 revision/独立 renderer 长期压力仍未覆盖 | 保留历史原文；不列当前 confirmed/open、不计本轮修复；不宣称通用 localStorage CAS |
| OBS-CDP-01，P3 待定因（UI-05） | [UI 资源证据](<UI-ACCEPTANCE.md#同条件夹具测量>)；两版 20 轮后 CDP 总节点均 +240 | live DOM/监听器稳定；静置+GC 后总节点保留；生产 React/retaining tree 尚缺 | 观察项不计 confirmed 泄漏，不写零残留 |

完整校准与独立命令见[UI 补充复核](<UI-ACCEPTANCE.md#曲库跨标签casaba补充复核>)。代码没有因历史文档而改回旧 adapter。

## 非缺陷发布门禁

| 门禁 | 现状 |
| --- | --- |
| 正式宿主 GUI | WCU_POLICY_DENIED，用户可见音画、持久化/重启、DPI 等 not-run |
| 两项媒体再分发 | whale 上游 BSD 明确包括 media/*.mp4，范围子项有依据；确切 2K 变换链/原始权属、bigfish 的 Nexus 分发范围仍待证；N092-P2-08 的最终包收录另验 |
| 最终包 | r2 的代码测试/安装记录保留为该字节历史；许可全文与报告增量后，r3 prepack pending，最终包收录、hash 对账、安装及生命周期另验 |
| CRLF 工具解释 | 原基准即 CRLF；Standards 独立使用一次性 cr-at-eol 且保留真实尾空格/tab 检查，exit 0，不计产品问题 |
