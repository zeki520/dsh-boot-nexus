# Nexus Studio Phase0 独立质量与安全复核

初版日期：2026-12-05。初版审阅对象为0.8.2 Phase0基线，基线发现保留原裁定。2026-12-06父侧交接的限定修后closure单列于末节；该增量不构成整包修后验收，目标候选仍按既有发布门禁管理。

## 范围与裁定口径

- 项目为 F:/dsh插件工作区/_work/nexus-550c-20261203，分支 feat/550c-integration-20261203。HEAD e14631ac400e6f91ba9cb3b79b2fd285bdc35a76 不是 0.8.2 基线；已有未提交改动。快照、备份与主会话测试见 [BASELINE_AUDIT.md](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/BASELINE_AUDIT.md:1>)。
- 源码与已安装 manifest 为 0.8.2；实际宿主 0.2.2-rc.1。以下行号均指审阅时基线；不能用正在变化的修复工作树反推基线已无问题。
- 已使用 code-security-audit、dsh-plugin-guide、verification-before-completion。按入口、补偿控制、sink、触发条件和证据裁定；当前用户可触发的质量故障与跨主体安全漏洞分开记录。
- 仅审阅项目和真实关联宿主代码；未读取或回显用户照片、二维码、曲库正文或真实凭证。有界故障只使用合成输入。独立审阅者没有产品、宿主、其他插件代码写入，没有构建、安装、提交或上传。主会话另授权创建本文档。
- CodeGraph CLI 已实际报缺失，后续使用 OPS 读搜。正式 GUI 的 WCU 调用返回 `WCU_POLICY_DENIED: this address belongs to the DSH host`，未改道规避；桌面音画、GPU/DPI 为待验。
- 按主会话要求停止 Phase0 扩展搜索与新测试。三个分域均已给最终交接且无后台 job；后续仅根据候选 diff 进行修复验证和对抗复审。

## 当前裁定

| 分类 | 当前独立结果 | 证据边界 |
| --- | --- | --- |
| P0 | 无 confirmed 项 | 不等于全库无漏洞 |
| P1 质量 | Q-STATE-02、Q-DATA-01 | 源码、合成故障、独立静态反证复核 |
| P2 质量 | Q-STATE-01 | 生产归一化参数与 fake clock 复现 |
| P3 | 无 confirmed 项 | 最小化及边界硬化建议不包装为漏洞 |
| confirmed 安全漏洞 | 0 | 未建立跨主体攻击链 |
| needs-validation | PRIV-LOG-1、PRIV-URL-1、SUPPLY-02 | 不定级，保留各自 BLOCKER |
| 全量安全通过 | 未裁定 | 有明确 incomplete 项 |

其他质量域的 Q-STATE-03、Q-PREVIEW-01、Q-UI-01/02、Q-OWNER-01、Q-TEMPLATE-01 见 [主会话基线清单](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/BASELINE_AUDIT.md:22>)，不计入本审阅独立复现数量。本文所有质量项 STATUS=open，未做 fixed 裁定。

## 已确认的独立质量发现

### Q-STATE-02：屏保异常退出遗留黑层和滚动锁

优先级 P1；VERDICT=confirmed（质量）；STATUS=open。

- 源码：[50-boot.js:138](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:138>) 空屏保池与 [50-boot.js:158](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:158>) 媒体 error 直接 wake；[50-boot.js:185](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:185>) onRevealed 未 stopSaver/exitSaver；[50-boot.js:394](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:394>) 仅在 FSM 仍为 saver 时清理。
- 层和锁由 [40-stage.js:205](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/40-stage.js:205>) 管理。已回读生成物 [runtime.js:1448](<F:/dsh插件工作区/_work/nexus-550c-20261203/lib/runtime.js:1448>)、[runtime.js:1468](<F:/dsh插件工作区/_work/nexus-550c-20261203/lib/runtime.js:1468>)、[runtime.js:1495](<F:/dsh插件工作区/_work/nexus-550c-20261203/lib/runtime.js:1495>)，相同缺陷路径存在。
- 触发与证据：启用 saver，进入空池或触发屏保媒体 error；合成结果 state=revealed、phase=saver、rootPhase=saver、locked=true。继续 pointermove、Escape、root click 仍残留；dispose 后 pending=0、locked=false。
- 影响：FSM 已认为恢复，但黑层与锁仍占用宿主交互。独立输入域再次确认 [10-fsm.js:142](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/10-fsm.js:142>) wake 仅改状态、clearStage 仅清子元素，没有补偿；锁为计数，重复进入还可能累加。此项是 UI 可恢复性质量故障，不定为跨主体 DoS。
- 修法：所有 saver 离开路径集中 stopSaver 与 stage.exitSaver，再转换状态。断言 FSM、stage phase、遮罩、锁一致，覆盖空池、全禁用、解码失败和后续再次进入。

### Q-DATA-01：损坏配置备份失败后仍覆盖原件

优先级 P1；VERDICT=confirmed（质量，故障注入）；STATUS=open。未证明当前用户已发生实际数据丢失。

- 源码：[config.js:405](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js:405>) 吞 copyFile 错误，仍返回 corrupt=true、backup 并声称 original kept at；[index.js:218](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:218>) 随后以默认值原子重写原路径，没有 backupSucceeded 闸门。
- 触发与证据：原 JSON 损坏；合成 fs.copyFile 抛 EIO，而后续 mkdir/write/rename 成功。使用实际 helper 并对应初始化分支的内存模型得到 backupExists=false、warningClaimsKept=true、lostOriginal=true。
- 证据边界：未触碰真实配置，未完整启动真实 Host。独立输入域静态复核同意无补偿；持续磁盘满若同时导致后续写失败，则不满足此复现条件。真实 Windows I/O 条件频率未测。
- 影响：唯一原件被默认值覆盖，提示还错误宣称有备份，直接影响用户数据保留。
- 修法：显式返回 backupSucceeded/readError；备份失败只使用内存默认值并禁止自动覆盖。相邻 [config.js:394](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js:394>) 将非 ENOENT 读失败当 exists=false，应与缺文件分开，避免 [index.js:227](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:227>) 误走迁移。
- 测试不足：[config.test.mjs:123](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config.test.mjs:123>) 主要覆盖备份成功、缺文件和正常读写，缺备份失败、非 ENOENT、初始化保护组合断言。

### Q-STATE-01：活跃操作仍按首次揭示时间触发屏保

优先级 P2；VERDICT=confirmed（质量）；STATUS=open。

- 源码：[50-boot.js:114](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:114>) armSaverIdle 从 revealed 起计时；[50-boot.js:402](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:402>) onActivity 未在 revealed 重置 idle。
- 触发与证据：生产 normalize 后 idleMs=30000、fadeMs=200；fake clock 接近到期时发 pointermove/keydown/wheel，距最后输入 100ms 仍进入 saver。
- 修法：revealed 活动重置 idle deadline，节流高频输入；补临界点输入、持续活动测试。[runtime.test.mjs](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/runtime.test.mjs>) 的正常 saver 唤醒与终态清理未覆盖此不变量。

## 安全候选、反证与加固观察

### AUTH-01：匿名配置、诊断访问或 CSRF

VERDICT=rejected；CONFIDENCE=high。

- [index.js:378](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:378>) → [routes.js:189](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js:189>) 统一 guard → [routes.js:42](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js:42>) createTrustFence。Connection 缺失或异常 fail-closed。
- 实际宿主 [client-connection:737](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js:737>) requestRejection→admit；[同文件:240](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js:240>) 检查 Host、Origin、Sec-Fetch-Site，之后验证 browser cookie 或有效 live API peer。
- [同文件:347](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js:347>) Cookie 为 HttpOnly、SameSite=Strict；[同文件:559](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js:559>) 校验签名、payload.authority、时间窗。cookie 名忽略端口的本机补丁没有取消 authority 校验，名字碰撞不足以推导跨端口放行。
- [host-webserver:459](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-host-webserver/lib/index.js:459>) 直接 match→handler，无外围全局鉴权；补偿来自上述明确连接桥。宿主返回 number 401/403 被 Nexus 默认转为 403，是契约兼容细节，没有形成放行。
- 分域对照已安装与工作树 routes.js SHA-256 均为 7b1a488b6f0d6bfa367709722875af1fc4f96c17f358ba27aa0cda8f2a6577a6，仅证明该文件相同。真实 Host/Origin/Session 联测未运行。

### AUTH-02/03/04：Suite capability、启动 token 与 API 权限

- AUTH-02 rejected/medium：[index.js:47](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:47>) randomBytes(32) token、[index.js:138](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:138>) token-scoped base、[suite-routes.js:69](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite-routes.js:69>) exact path/segment 校验。Suite 未用 trust，但没有无 token 攻击链；其 diag 仅 204 无写入。可统一 trust 作加固，不将缺失单独认定漏洞。
- AUTH-03 rejected/high 静态：[frontend-static:68](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-host-frontend-static/lib/index.js:68>) 在读取 index bytes 前先 authorizeIndex；[client-connection:458](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js:458>) 有效 root ?token 先 mint cookie、303 Location ./、no-referrer 并 return false。干净 URL+认证 cookie 才渲染 index，/connect 同样先 302 clean mux。标准启动 token 直达 href probe 的链被推翻，不覆盖任意其他 URL。
- AUTH-04 rejected/medium：[client-connection:505](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js:505>) /connect 要求 launch token 与单次 answer|none 声明；[同文件:781](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/lib/index.js:781>) publishPeer 始终 principal.kind=owner。[该包 README:49](<E:/deepseekharness/resources/app/dsh/node_modules/@deepseek-ai/dsh-client-connection/README.md:49>) 说明 interactions 仅控制 forwarded events，none 不是只读角色；未证明 Nexus 配置越权。完整非 owner API 权限集仍未核。

### PATH-IN-01/02/03 与 XSS-IN-01

- PATH-IN-01 rejected/high：[routes.js:313](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js:313>) media/:id → [assets.js:42](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/assets.js:42>) safeId 与精确数组 find；请求值不拼接文件路径。配置目录来自宿主配置，不是 POST。内存 fixture 5/5 不匹配不透明穿越、原文件名、constructor、__proto__。
- PATH-IN-02 rejected/high：[550c-routes.js:57](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:57>) 固定 resourceMap，逐级 lstat 禁符链、O_NOFOLLOW、fstat(dev/ino) 后 streaming/finally close；malformed/unknown fixture 7/7。真实 Windows junction/ancestor race 未验证，不声称完全消除 TOCTOU。
- PATH-IN-03 rejected/medium，作为加固：[suite-routes.js:76](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite-routes.js:76>) 解码后逐段白名单，禁点段/反斜线/NUL；[suite-routes.js:118](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite-routes.js:118>) 音乐与模板资源使用词法 inside 后 stat/createReadStream，缺祖先 realpath/lstat。但没有找到较低信任主体上传或植链入口，操作者自行放链是 self-impact，未成立跨主体越界。建议复用 550C 固定 FD streaming；若发现低信任写链来源须重开。
- XSS-IN-01 rejected/high：[suite-shell.js:1](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite-shell.js:1>)、[550c-routes.js:33](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:33>) 对 script JSON 转义；闭合 script payload fixture 1/1 被阻断。实际 [nexus-ueg.html:1362](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/nexus-ueg.html:1362>) 与身份卡字段为 textContent；roster innerHTML 来源为内部常量和数字。照片经 [client/index.js:991](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/index.js:991>) 10MiB 检查、中心裁剪为 256×256 JPEG，不保留原 EXIF。
- 未完整追完 [show.js:279](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/show.js:279>) opt.* innerHTML 调用者，未用浏览器实测恶意图片/CSS URL；均为 coverage incomplete，不凭字符串命中报漏洞。

### PRIV-LOG-1：自动诊断完整 URL 与运行错误

VERDICT=needs-validation；CONFIDENCE=medium；无严重级别。

- 确定数据流：[client/index.js:43](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/index.js:43>) apply/800ms probe 包含完整 href、api.error、末 15 条 logs → 同源 /diag → [routes.js:285](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js:285>) trust+16KiB 限额 → [index.js:392](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:392>) 原样 JSON 交给本地 diag append。自动 probe 不受 trace 开关控制。
- 反证：标准启动 token 先清 URL，见 AUTH-03。BLOCKER：缺清洗后正常页面仍含真实秘密 query/fragment、及日志被另一主体读/导出的证据；未读取真实凭证或日志正文。
- 建议：仅记 pathname/去 query/hash 路由标签，server 白名单 schema、字段/数组/总长限制与脱敏，设置日志保留期/trace opt-in。合成 TEST_SECRET 不应进入 POST/日志的新红测未运行。

### PRIV-URL-1 与 PRIV-BRIDGE-1：550C 身份、照片与二维码

- PRIV-URL-1 needs-validation/high（仅数据流），无严重级别：[550c-engine.js:2753](<F:/dsh插件工作区/_work/nexus-550c-20261203/lib/550c-engine.js:2753>) 将 operator 姓名和身份卡文本置于同源 UEG query；照片/二维码不在 query。BLOCKER：未发现插件记录该 query，未证明 access-log、Referer 或跨主体读取；建议文本亦经现有消息桥传递。
- PRIV-BRIDGE-1 rejected/high：[550c-engine.js:2777](<F:/dsh插件工作区/_work/nexus-550c-20261203/lib/550c-engine.js:2777>) 向精确 inner.contentWindow 发送照片/QR，target 当前 origin（仅 null 分支 *）；[550c-engine.js:2820](<F:/dsh插件工作区/_work/nexus-550c-20261203/lib/550c-engine.js:2820>) 接收 source+origin 校验。实际派生 [nexus-ueg.html:1384](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/nexus-ueg.html:1384>)、[nexus-ueg.html:1497](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/nexus-ueg.html:1497>) 接收同时检查 parent+origin，不只审 pristine 上游。
- [550c-routes.js:192](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:192>) 使用同源 parent.localStorage；消息还校验 ns/v/nonce/source/origin，frame CSP 收紧 self/nonce。[550c-adapter.js:32](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:32>) 逐键事务回滚、字段白名单、QR 长度和位矩阵限制；音乐读取/解码后进入传入 storage，失败撤销。未将同源共享存储当成新跨主体漏洞。
- PRIV-API-1 rejected/high：[index.js:328](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:328>) 同用户受 trust 保护的配置响应显示路径属于预期 UI；媒体投影仅 id/name/mime/kind/size，无 disk path。

### SSRF-IN-01、PRIV-EGRESS-1 与 SUPPLY-01/02

- SSRF-IN-01、PRIV-EGRESS-1 rejected/high：[550c-routes.js:375](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js:375>) 仅固定两个 registry latest URL；fetch 为 redirect:error、6s abort、响应头与实际 stream 双限 256KiB，无用户 payload/转发头。tarball 仅返回校验元数据，不下载执行。QR 库从同源固定两个文件加载；第三方 URL 命中主要为许可证/算法注释，未发现媒体上传链。
- SUPPLY-01 rejected/high 静态：[build-550c.mjs:8](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:8>) 固定 df7d202f62088897f476961ef87f408fb525b1ac，patch anchor 计数不符终止；[build-550c.mjs:69](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:69>)、[build-550c.mjs:113](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:113>) 剥 update/apply/autostart；[build-550c.mjs:280](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs:280>) 要求同 commit 与 86 文件 bytes/hash。[package-550c-source.mjs:7](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/package-550c-source.mjs:7>)、[package-550c-source.mjs:43](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/package-550c-source.mjs:43>) 约束压缩体≤16MiB，精确 file set/路径/base64/bytes/hash 在 wx 恢复前验证。自带 manifest 完整性不等于独立供应者签名。
- SUPPLY-02 needs-validation/low，无严重级别：[release-asset.yml:5](<F:/dsh插件工作区/_work/nexus-550c-20261203/.github/workflows/release-asset.yml:5>) 为 manual dispatch 输入+checkout，npm pack 触发 prepack，GH_TOKEN 仅 upload 步。BLOCKER：没有独立攻击者可控 ref/脚本输入到发布执行链证据。浮动 actions、peer 范围、无 root lock 单独不作漏洞。未联网 npm audit/CVE 查询，不能声明依赖无已知漏洞。

## 状态、并发与资源反证

- [index.js:371](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:371>) writeChain 串行并 catch 恢复，首个写失败毒化后续保存候选 rejected；[config.js:418](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js:418>) 临时文件+rename，失败清理临时文件。Q-DATA-01 是备份成功闸门缺口。
- RES-IN-01 rejected/high：[routes.js:69](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js:69>) JSON 默认 64KiB、diag 16KiB，超限 reject+destroy；[routes.js:104](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js:104>) stream、单 Range、HEAD、close destroy、nosniff。内存 limit 16-byte 输入 17 字节得到 413+destroy，multiRange 拒绝、巨大 suffix 归零，共 3/3。
- [20-clock.js:21](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/20-clock.js:21>) 集中 timer/interval/frame；[30-media.js:143](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/30-media.js:143>) 8s timeout+AbortController，[30-media.js:194](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/30-media.js:194>) 释放 ObjectURL 等；[50-boot.js:484](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:484>) 最终 dispose 统一清理。终态清理不证明所有中途状态转换正确。
- QR 解码原图路径 [login.js:202](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/login.js:202>) 缺源字节/像素限，入口是真实用户本地选图。仅当前浏览器资源影响，记加固，不报跨主体 DoS。未加载用户 QR。未以巨型文件、无限速、无 CSP 或字符串命中单独报漏洞。

## 已执行证据与可信测试不足

主审有界命令在 F:/dsh插件工作区运行，均退出 0；未修改产品：

```bash
node .nexus-phase0-state-evidence-66325632.mjs
node .nexus-phase0-config-evidence-66325632.mjs
```

- [状态脚本](<F:/dsh插件工作区/.nexus-phase0-state-evidence-66325632.mjs>)：34 行；生产 normalize 参数；active-input、empty-pool、media-error 三场景，dispose pending=0/locked=false。
- [配置脚本](<F:/dsh插件工作区/.nexus-phase0-config-evidence-66325632.mjs>)：19 行；Map fs 注入 copyFile EIO，实际 helper 与初始化分支组合模型；未完整启动 Host。
- 输入域：OPS 读取当前模块后 data URL 内存导入，无网络/磁盘 sink；21 assertions，completed=true、cases=21、passed=true，无 process exit code。覆盖 opaque id 5、range 2、缺失/throw fence 2、body 1、550C malformed/unknown 7、trust 1、apply409 1、frame CSP 1、script escape 1。
- 隐私域：`node --test test/550c-routes.test.mjs` 退出 0，数量未保留，未猜测；所有 registry fetch mock，合成 temporary 目录自清。`node --test --test-reporter=tap test/550c-settings.test.mjs`：8 tests / 8 pass / 0 fail / 0 skip，131.3295ms；Map storage、VM、合成音频/QR，create550cFactory 仅内存函数，未触发构建写盘。
- 宿主域：`node --test --test-name-pattern='trust fence|a rejected request|mountRoutes' test/routes.test.mjs`：退出 0，3 tests / 3 pass / 0 fail，83.8771ms；验证 fail-closed、handler 短路、挂载释放，未验证真实 HostConnectionService/Origin/Session 联动。
- [主会话基线记录](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/BASELINE_AUDIT.md:15>) 为 171 tests、170 pass、0 fail、1 skip，Windows file symlink privilege not available；这不是本审阅重跑，也不补齐 Windows 链接行为。
- 通过正常路径、VM 或 MemoryHost 测试不足以签收失败路径恢复、真实视觉/声音或 Host admission；上述已确认质量缺陷正说明关键不变量测试缺失。新增最小化红测、真实 Host Session/Origin fixture 未运行，按收口要求停止。

## 覆盖缺口

| 域 | 已覆盖 | incomplete / 待后续验收 |
| --- | --- | --- |
| 数据隐私与日志 | 选择→draft→storage→实际 UEG bridge、同源 API/diag、固定 registry | Desktop 原生存储后端、真实日志导出/代理 access-log、打包截图/整个 source archive 未全面读；旧合成 JSON 不当本轮实测 |
| 输入注入与文件边界 | 四个 host 模块、生产挂载、主要媒体/身份 sink、path/JSON/script 内存 fixture | 未完整覆盖 client 1966 行与 show.js 所有 opt 调用者；真实 Windows junction/祖先替换竞态、恶意图片/CSS 浏览器实践 |
| 宿主鉴权与依赖 | 实际 0.2.2-rc.1 Host/Origin/Cookie/live-peer、index 清 URL 顺序、source 包静态校验 | 真实 Session/Origin 请求 fixture、完整非 owner 权限、CVE/锁解析、archive 恢复/重建、安装全包字节对照 |
| 业务状态与资源 | 三项独立质量复现，两项 P1 独立静态复核，队列恢复和终态资源释放 | 候选 diff 的仓库回归和对抗复测；正式桌面冷启动、音画、GPU/DPI、浏览器用户存储回滚 |

## 后续修复复审

- 本文初版保留基线 STATUS=open，不自行标 fixed。待主会话给候选 diff 后，以原缺陷负例、修后正例和相邻回归独立裁定，记录代码与命令证据。
- 核心验收前保持正式安装和用户数据；继续遵守 OPS 文件操作、CodeGraph CLI 缺失与 WCU host-address 边界。不因当前 confirmed 安全漏洞为 0 就签收整包安全。

## 2026-12-06限定closure补录（保留Phase0历史）

统一自动化后续增量：父侧fresh `npm test`已回传exit0，433 tests＝432 pass、0 fail、1 skip；PM已核对[最终日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1.log:453>)的计数与SHA，完整身份及初次失败历史见[矩阵第8.4/8.5节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。这是自动化整合批次通过，不提升为正式GUI/native、三臂性能或双轨回滚验收；runtime软体积预算warning仍保留。

### Q-AMBIENT-CROP-01：独立有限pass

Q-AMBIENT-CROP-01为独立closure有限pass：[当前cover裁剪](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js:236>)按媒体内在尺寸与视口计算居中source rect，再以9参数drawImage同步捕获；[捕获后立即wake](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:496>)保持capture在renderer仍attached时恰好一次，随后wake并dispose媒体。三原RED对应portrait video、ultrawide video、portrait image的source rect分别为[0,656.25,1080,607.5]、[640,0,1280,720]、[0,546.875,900,506.25]。父侧四文件定向回归59/59、exit0；原reviewer零编辑fixture独立复测23/23、exit0。该crop指屏保退出快照的cover构图，不是identity照片编辑器；裁定只到source/VM/Canvas API几何及资源释放，不涵盖GPU、真实像素、声卡、Desktop或整包。详见[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)的命令、时长、范围与SHA。

原reviewer的23项还覆盖指针burst上限、50轮preview交还、Canvas/rAF/MQL故障fail-open、8K双canvas预算及期限、晚fetch与Blob revoke；这些是source/VM/API断言，不是桌面原生或全库安全裁定。本文前述Phase0发现仍按各自finding追踪，不据此批量fixed。

### Suite preview fallback持久诊断：实际RED后修复

此前source-observed的Suite fallback持久诊断缺口已有实际RED→修复回归：[回退守卫](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:287>)现为`if (!ephemeral) diag(...)`，仅抑制临时预览走Suite→clip回退时的这条持久诊断。[真实隔离Host回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs:78>)在apply完成后读取diag原始字节，POST缺失Suite模板的预览，断言ephemeral=true、clip回退及act1-not-found，随后比较diag字节不变与config digest不变。父侧回传新用例实际RED后修复，邻近Studio routes组合共38 tests＝37 pass、0 fail、1 skip、exit0；本次仅核读源码/断言与文件SHA，未重跑。其他apply/runtime诊断不在此覆盖，仍保留其持久日志行为；此结果不证明preview全局零I/O，也不关闭完整持久写入隔离验收。命令、skip与身份详情集中于[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。

这是持久化隔离的质量回归记录，没有据此新增跨主体漏洞或隐私外传结论。测试仅使用隔离Host与合成缺失模板，文档核对未读取用户真实照片/QR/曲库，也未重跑产品测试。完整命令与身份见[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。

## 2026-12-06逐根因候选closure补录（66325632）

本节只追加当前工程候选的逐根因裁定。前述Phase0的RED、VERDICT=confirmed、STATUS=open及当时的not-run原文均作为历史保留；本节的candidate closed只更新列出的原根因候选结论，不是fixed COMMIT，也不是全产品、完整REQ或发布签收。原reviewer 66325632的五个fresh批次均由父侧转交；本文维护者核对实际fixture、断言和SHA，本单元未重跑产品测试。

| finding | 原分级/本轮不重定级 | 本轮候选状态 | 原触发证据入口 | 限定closure内容 |
| --- | --- | --- | --- | --- |
| Q-STATE-01 | P2 | candidate closed | [source playback-session](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs:96>) | 最后活动重置idle；生产归一化的30秒边界输入后保持revealed，距最后输入满30秒才进saver。 |
| Q-STATE-02 | P1 | candidate closed | [source playback-session](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs:96>) | 空池、全禁用和媒体error三条原退出路径均释放屏保媒体、遮罩和滚动锁；dispose后无pending timer。 |
| Q-STATE-03 | 沿用原分级 | candidate closed | [source playback-session](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-session.test.mjs:96>) | session/daily仅抑制Boot，保留同一resident owner；不创建Boot面，常驻屏保仍可进入并可释放。 |
| Q-DATA-01 | P1 | candidate closed | [Task1原review fixture](<F:/dsh插件工作区/.nexus-task1-review-66325632.mjs:36>) | 损坏配置备份EIO/ENOSPC/EACCES各连续save三次，均423；原字节保留、零write/rename、零迁移。非ENOENT读失败也阻用。 |
| Q-DATA-02 | 沿用原分级 | candidate closed | [未知键合并断言](<F:/dsh插件工作区/.nexus-task1-review-66325632.mjs:81>) | 新未知group字段与已有不相交extensions值共同保留；显式保存及重复normalize不丢原扩展值。 |
| Q-CAS-01 | 沿用原分级 | candidate closed | [配置最终发布窗口](<F:/dsh插件工作区/.nexus-task1-review-66325632.mjs:120>) | 真实capture和最终no-clobber link竞争返回409，保留完整外部canonical、previous和draft；不只比较sentinel。 |
| Q-PREVIEW-01 | P1 | candidate closed | [source playback-preview](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/playback-preview.test.mjs:122>) | 接口始终返回Promise；旧fetch即使忽略abort，过期响应先返回也不抢最新owner，最终只有一个root。 |
| Q-PREVIEW-02 | 沿用原分级 | candidate closed | [真实Host假值包络负例](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs:436>) | 显式null/false/0/空串config包络保持422/CONFIG_INVALID，不回落默认预览，配置原字节保持不变。 |
| Q-MEDIA-CAS-01 | 沿用原分级 | candidate closed | [Task4原review fixture](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs:108>) | registry最终capture/link窗口保留完整外部代并阻止后续导入；仅回滚本次新媒体，旧媒体与身份不受损。 |
| Q-SEED-CAS-01 | 沿用原分级 | candidate closed | [seed最终发布窗口](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs:179>) | 保留并使用最终窗口竞争写入的删除tombstone；后续bundle也不复活已显式删除项。 |
| Q-GENERATION-RECOVERY-01 | 沿用原分级 | candidate closed | [未决代重启阻用](<F:/dsh插件工作区/.nexus-task4-review-66325632.mjs:280>)；[配置恢复失败](<F:/dsh插件工作区/.nexus-task1-review-66325632.mjs:165>) | 发布和恢复双失败后保留精确代；重启不迁移配置、不补种、不猜测/重编媒体ID；扫描缺能力/EACCES时也阻用。 |
| Q-AUDIO-FX-01 | 沿用原分级 | candidate closed | [真实playCue原review fixture](<F:/dsh插件工作区/.nexus-audio-review-66325632.mjs:56>) | 限定真实playCue的WebAudio缺失/构造抛错与gain/首播fade-in四个原RED组合；邻近mute、只播放一次和fade终态正控保留。 |
| Q-AMBIENT-CROP-01 | 沿用原分级 | candidate closed | [ambient原review fixture](<F:/dsh插件工作区/.nexus-ambient-review-66325632.mjs:140>) | 限定三个原source rect及renderer仍attached时capture一次、随后wake/dispose；保留既有几何值，不推导GPU或音画结果。 |

证据批次严格分列：source playback-session+playback-preview 21/21、110.628ms；Task1原fixture 30/30、557.885ms；Task4原fixture 22/22、847.7887ms；audio仅^Suite匹配10/10、113.7119ms；ambient原fixture 23/23、209.6199ms。五批均exit0、0 fail、0 skip、stderr空；这些是原reviewer fresh结果，不是本轮文档检查结果，也不相加为整包结果。source用例已核对loadRuntime(..., { source: true })，不是旧lib运行。完整入口、SHA与证据缺项见[矩阵第9节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。

CAS/seed/media closure只覆盖已注入的最终发布窗口、精确代保留与未决代阻用。oldFD写入、进程kill、断电、任意外部写者线性化仍未据此关闭。Suite只到真实playCue的四个原RED组合；crop只到三个几何rect和attached后dispose。native/真实声卡、GPU/音画、三臂性能、正式安装、真实browser存储备份/恢复、完整双轨回滚及6/14备份缺口继续open。

### Q-MUSIC-CAS-RESIDUAL-01：跨tab无CAS残余窗口

**P2；VERDICT=confirmed（质量）；STATUS=open。** 证据来自bc3f独立reviewer经父侧转交的原样adapter纯内存交错复现；本单元仅核对源码与身份，未声称亲自重放这三例。[transaction比较/提交](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:32>)及[补偿ownership比较](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:67>)仍使用分离的同步get/compare/set。

| 已确认窗口 | 注入时序与观察 | 保留的未闭环合同 |
| --- | --- | --- |
| A：最后verify后提交 | 最后verify第4次data get的afterGet中，在metadata已比较完、A尚未写index时插入B；A随后覆盖B.index，直到下一轮current差异才发现；补偿后B.index=null而B.data仍在。 | 任意交错下赢家索引与数据整体保留仍open。 |
| B：补偿比较后写入 | 回滚current ownership getter已捕获A值、返回前置入external-after-compare；restore仍删除外部current。 | ownership比较与restore之间的跨tab写入仍open。 |
| C：同字节ABA | 外部先改中间代再回到相同字节，补偿随后删除该同字节data。 | 字节相等不证明代身份相同；ABA代保留仍open。 |

[源码边界注释](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js:217>)已明确localStorage无CAS及最后compare到set/restore、同字节ABA的边界；文档或注释声明不构成修复。不得由原触发的限定closure推导“任意跨tab交错不丢库”、全部音乐P2或全产品closed。

bc3f fresh为53/53（43 music+10 settings）、exit0、238.34ms；另一个17ms纯内存矩阵共33场景，其中30个兼容/原触发正向场景0断言失败，另3个专门证明上述残余窗口仍在，不能写为33项修复通过。原期限问题在data.setItem不派timer时，8000/8001ms均reject并还原、7999ms成功，共4位置×3时间12场景；这是逻辑deadline，不能抢占同步调用。原A.data注入B完整raw元数据等6位置已能观察冲突并保护赢家，只作原根因限定candidate closure，与前述13项分列。

最新454整包自动化是另外一个父侧执行批次，非五批独审推导：[final日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1-final.log:474>)为454 tests/453 pass/0 fail/1 skip，34690.669ms；旧433及初始RED保留。该结果不关闭本节音乐残余或原生、性能、备份、回滚门禁。
