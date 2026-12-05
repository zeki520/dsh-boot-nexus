# Nexus Studio 基线审计

日期: 2026-12-05。阶段: Phase 0，产品源码尚未改动。本文区分源码、磁盘安装、隔离组合测试与正式桌面运行态。

## 实物与备份

- 源码工作树: F:/dsh插件工作区/_work/nexus-550c-20261203；分支 feat/550c-integration-20261203；HEAD e14631ac400e6f91ba9cb3b79b2fd285bdc35a76 不是 0.8.2 基线。
- 已通过 Git 管理器将所有 tracked 与非 ignored untracked 内容保存为 402 项快照。引用 refs/nexus/baseline-082-20261205-2133，提交 13b1646472cba5cc448c20d5d2330bc91ff1b6b4；使用独立 source.index，未移动分支或修改原 index。
- 源码及已安装 manifest 均为 0.8.2，SHA-256 f1c6348046107d96615e87801001af16df1391c890280a49e487f191fc4a9628。Node 24.22.1；npm 11.19.1；真实 DSH 0.2.2-rc.1。
- 本地备份根: C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133。已逐文件复制 0.8.2 tarball、历史安装收据、当前 profile manifest/lock/cordis 两文件及 Nexus JSON。
- OPS batch 媒体快照完成 2/2 项、205996995 字节，包含隐藏 .bundled-media.json 和空 startup-music 目录；目录 revision f11ee61736d613e3782be936080c5de32a045cb6eaa1ad4c0b706cbb2d1ecc49。已安装 Nexus 实体备份完成 1/1 项、279121064 字节、472 entries，revision 2358545f6e1bdd8398979d3873c816a221bd396699543f691a42616ec4c14280。
- 浏览器 dsh-550c-boot:* 中已导入曲库、照片、二维码尚未导出。文件备份不等于浏览器域备份。升级保持原键与存储格式；完整用户态回滚门禁仍待覆盖该域。
- ignored 测试 node_modules 不入源码快照；旧合成浏览器工件保留原处。正式媒体与用户身份内容未上传。

## 本轮新鲜基线

- npm test，退出 0: 171 tests，170 pass，0 fail，1 skip，35407.3299 ms。skip 原因是 Windows file symlink privilege not available。
- 既有真实 React/ReactDOM 18.3.1 + Edge 隔离夹具，退出 0，22 项交互检查通过。包括共享保存、故障回滚、实际二维码编解码、256×256 照片、18/23 秒 WAV 导入、同名曲目、320/390 px 布局。该夹具使用 MemoryHost，预览仅记录，未证明正式桌面音画。
- 本轮浏览器报告位于备份根 browser/unified-card-report.json，410972 字节，SHA-256 8bd753ca97d7036d34575b196fb2de8d48b816ab702b9f7a818dc203426427c2。报告含合成图像/音频数据，仅本地保存，不整包打印。
- 正式 GUI http://127.0.0.1:60416 的浏览器操作返回 WCU_POLICY_DENIED: this address belongs to the DSH host。未换通道绕过。桌面冷启动、实际声音、GPU、DPI 与正式加载版本均为 not-run。

## 已确认发现

| ID | 级别 | 触发与观察 | 源码锚点（基线） | 修复方向 |
| --- | --- | --- | --- | --- |
| Q-STATE-01 | P2 | revealed 后继续输入，距最后输入 100 ms 仍进入屏保 | src/runtime/50-boot.js:114、402 | 以最后活动为准重置 idle |
| Q-STATE-02 | P1 | 空池/全禁用/视频 error 后 state=revealed、phase=saver、locked=true；输入仍保留黑层 | src/runtime/50-boot.js:138、158、185；src/runtime/40-stage.js:205 | 所有 saver 离开路径集中释放层与锁 |
| Q-STATE-03 | P2 | session/daily 片头已播直接 return，全局服务与屏保均未建立 | src/runtime/50-boot.js:48 | BootGate 与常驻服务分离 |
| Q-PREVIEW-01 | P1 | 连续预览，旧请求先返回并处置当前 owner，新请求失效；preview 返回 undefined | src/runtime/50-boot.js:446 | Promise、epoch、abort 和单 owner |
| Q-DATA-01 | P1 | corrupt 备份 copy EIO 被吞，后续默认值 rename 覆盖原件，warning 却声称保留 | src/host/config.js:405；src/index.js:218 | 明确 backupSucceeded/readError，失败时只读内存默认值 |
| Q-UI-01 | P2 | 预览先 save；任何分区预览都会写入全卡草稿 | src/client/index.js:934 | 无保存临时 plan 与临时 550C storage |
| Q-UI-02 | P2 | saved 后再次修改普通字段仍显示已保存；保存中编辑可被旧回包覆盖 | src/client/index.js:855、920 | baseline/draft/editRevision 与应答合并 |
| Q-OWNER-01 | P2 | Nexus 先注入、legacy 后推行时两者并存；仅顺序夹具已证实 | src/host/rows.js:69 | 最终 table owner 仲裁，保留生命周期 disposer |
| Q-TEMPLATE-01 | P2 | Map 后写覆盖先写，bundled 元数据盖过同 ID 用户模板 | src/host/suite.js:167 | 读取与列举采用同一用户优先合同 |

以上状态机与数据故障为质量问题，未冒充跨主体安全漏洞。审查工程师本地有界脚本已复现 Q-STATE-01/02、Q-DATA-01；高级开发者复现 Q-STATE-03、Q-PREVIEW-01、Q-OWNER-01。最终修复必须写入仓库回归测试并独立复测。

## 兼容事实与缺口

550C 上游 0.5.2 / df7d202f62088897f476961ef87f408fb525b1ac，86 原文件保持 pristine；派生产物经构建变换生成。Suite vendored 包实际 2.16.11，含历史回移补丁。MIT 与 Apache-2.0 依赖声明随包保留。550C 曲库原始字节上限 3774464，共享于单曲与曲库总量；其注释配额不是当前宿主实测值，本轮先保持此限额。

64 KiB 是 runtime 构建软预算，96 KiB 才是项目硬预算；与 Config POST 64 KiB body 限额分开。当前运行时 64778 字节。wallpaper 目前仅模型/迁移/plan 保留，没有运行消费；pointerEffect 也需验证，不能按有字段就签收功能。

安全分域仍 incomplete；diag 完整 URL/stack、Suite 符链路径是待核实候选。已排除固定 registry SSRF、同用户路径显示泄漏、无锁保存等无证据结论。存在写队列、原子 rename、550C source+origin+nonce、allowlist 与清理补偿控制。
