<div align="center">

<img src="docs/screenshots/brand-icon.png" width="96" height="96" alt="dsh-boot-nexus">

<h1>dsh-boot-nexus</h1>

**DeepSeek Harness 的开机演出：片头、Suite 冷启动、550C / UEG、壁纸与屏保，一次只播一件事。**

<sub>[中文](README.md) · [English](README.en.md)</sub>

[![version](https://img.shields.io/badge/version-0.10.0-7c8cff?style=flat-square)](package.json)
[![license](https://img.shields.io/badge/license-MIT-3fb950?style=flat-square)](LICENSE)
[![tests](https://img.shields.io/badge/tests-529%20pass%20%2F%201%20skip-3fb950?style=flat-square)](docs/TEST_MATRIX.md)
[![platform](https://img.shields.io/badge/DeepSeek%20Harness-plugin-8b5cf6?style=flat-square)](https://github.com/zeki520/dsh-boot-nexus)

[安装](#安装) · [截图](#截图) · [它能做什么](#它能做什么) · [设置卡](#设置卡) · [配置](#配置) · [构建与测试](#构建与测试) · [致谢](#致谢) · [更新日志](CHANGELOG.md)

<img src="docs/screenshots/settings-overview-0100.png" width="880" alt="Nexus Studio 设置卡 · 总览">

</div>

**0.10.0 新增** · 在总览选择启动模式、调节音量并预览草稿。素材库支持直接预览与单文件拖放导入。[下载插件](https://github.com/zeki520/dsh-boot-nexus/releases/tag/v0.10.0)

---

## 这是什么

一个插件，三套引擎。

DeepSeek Harness 每次启动都能在画面上演一段东西：视频片头、Suite 六幕冷启动、550C / UEG 动画登录。这些原本是三个互相独立的插件，同时装会抢同一层画面——`#dsh-startup-root` 与 `.dshba` 都拿最高 z-index，两边都写 `html` 锁、都订阅 `webserver/index-inject`，9 秒与 15 秒各退场一次。

nexus 把三套引擎收进同一层：一个根节点、一个状态机、一个时钟、一份配置、一张设置卡。启动时按策略挑一个引擎播完，其余让位；检测到旧注入行时主动让位，不竞速。

## 播放与编排

<img src="docs/screenshots/settings-playback-0100.png" width="910" alt="播放与编排">

0.10 设置卡在桌面指针设备上按 13px 基准、44px 点击区排版；窄容器自动切单列，触控优先设备保留更大尺度。

## 安装

要求 Node.js `>=22.19.0`、DSH `>=0.2.2-rc.1`。包内 `engines.dsh` 由宿主真实兼容检查器执行，早于该门槛的宿主会被拦截；该范围是最低准入条件，未来版本仍需验证。本次真实服务与生命周期回归使用 DSH `0.2.2-rc.5`。

```powershell
git clone https://github.com/zeki520/dsh-boot-nexus.git
cd dsh-boot-nexus
npm install
npm run build
$v = (Get-Content package.json -Raw | ConvertFrom-Json).version
npm pack --pack-destination "$env:USERPROFILE\dsh-plugins"

dsh plugin --profile desktop remove dsh-boot-nexus
dsh plugin --profile desktop add "file:$env:USERPROFILE\dsh-plugins\dsh-boot-nexus-$v.tgz"
```

装完**完整退出并重开 DSH**。首次运行自动播种素材：包内自带 5 段片头 + 7 段屏保（原画质 720p–4K，约 197 MB），复制到 `$DSH_HOME/boot-nexus/media`，装完第一次开机就有画面。

`0.9.2` 修复本地日期频率、Suite 交互选项和重新启用的会话／令牌范围。当前验证范围：正式桌面原生验收（N01–N21）、同机三臂性能、完整 profile／浏览器备份与双轨回滚尚未跑完。切换正式 profile 前请先读 [回滚门禁](docs/ROLLBACK.md)。

## 它能做什么

- **一次只播一件事。** 片头、Suite 两幕、屏保共用一个根节点、一个状态机、一个时钟，不会出现两个插件抢同一层。
- **三套引擎，择一或随机。** `random` 在视频与 Suite 之间各半，`random-all` 在视频、Suite、550C 之间等概率，也可固定成任意一种。
- **先预览，再保存。** 草稿预览不写入配置、不改启动频率标记，结束后恢复常驻服务；音乐库导入／改名／移除是明确标注的即时操作。
- **八区设置卡。** 总览、播放与编排、视觉与动效、音频、身份与品牌、素材库、屏保与壁纸、高级与诊断，带草稿撤销、重载、校验定位与导入导出。
- **自包含。** Suite 引擎、模板、语音、音效与 550C 上游源码随包发布，删掉旧插件仍能播。
- **素材本地管理。** 显式导入／重扫、可见项缩略图、编码名只报容器声明（不等于实际解码能力）。

## 设置卡

- 顶部工具条固定显示插件版本与保存状态，保存／撤销／重载／预览／收起共用一套。
- 八区独立导航，切换分区保留草稿与可定位错误；面板变窄自动转单列。
- 音频六路 0–1 倍率（master / video / suite / music / voice / effects）加 `audio.muted`，静音不抹除倍率；旧引擎淡入淡出与 duck 保留。
- 素材库支持筛选、排序、网格／列表、批量草稿启用；单次导入 512 MiB、总库 4 GiB、单池 500 项。
- 所有控件有可访问名称与可见焦点，44px 点击区在 1180 / 820 / 390 / 280 四档宽度都有浏览器测试。

## 配置

唯一文件 `$DSH_HOME/dsh-boot-nexus.json`。首次启动只读迁移旧文件（`dsh-startup.json`、`chat-wallpaper.json`、animation 的 settings 候选），旧文件不被改写，未知键保留在 `legacy.*`。

| 键 | 说明 |
|---|---|
| `boot.choice` | `random` / `random-all` / `clip` / `suite` / `550c` |
| `boot.suiteAct1` / `boot.suiteAct2` | `auto` 或具体 suite 模板 id |
| `boot.suiteAct2Ms` | 第二幕时长上限，`0` 表示按模板原长 |
| `boot.suiteHoldMs` / `boot.suitePopupMs` | 每步自动停留 / 身份卡单独停留，`0` 表示不干预 |
| `audio.*` | 六路 0–1 倍率加 `audio.muted`（默认 false） |
| `identity.*` | 身份卡与品牌字段 |

`cordis.patch.yml` 里只有 `configFile` / `mediaDir` 两个宿主路径，行为字段不进 patch，避免第二份真相。

## 目录

```text
src/index.js            Host 组合根
src/host/               配置、CSS、注入行、资源、路由、素材身份、编码声明
src/runtime/            状态机、时钟、媒体、壁纸、舞台、编排
src/client/index.js     客户端就绪 + 八区设置卡
assets/suite/           vendored Suite 引擎、模板、语音、音效
assets/550c-upstream/   86 份上游跟踪文件与派生清单
scripts/                build-550c / build-runtime / verify-installed
test/                   行为回归与浏览器测试
docs/                   设计、测试矩阵、回滚、验收、审查记录
```

## 构建与测试

```powershell
npm test            # node --test，全部回归
npm run build       # 生成 lib/550c-engine.js 与 lib/runtime.js
npm run test:package
```

上版 0.9.2 结果见 [发布工程报告](docs/release-0.9.2/RELEASE-REPORT.md)，其中分别记录基线、修复回归、真实 rc.5 服务、浏览器和安装层证据。宿主集成测试须设置 `DSH_INSTALLED_ROOT` 指向真实 DSH 包根；浏览器测试须安装 `test/helpers/unified-card` 的测试依赖并将其 `node_modules` 设为 `NODE_PATH`。缺失夹具依赖会使测试失败，不能作为业务回归结论。

本轮基线含已跟踪的 CRLF 文件，空白检查使用下列单次参数，将行尾 CR 识别为换行的一部分；不改全局 Git 配置：

```bash
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check 5a994b0b61ae78fafc7c83dbedf6548ce7546dc9
```

## 诊断

```js
__BOOT_NEXUS__.state      // arming / playing / handoff / revealed / saver
__BOOT_NEXUS__.phase
__BOOT_NEXUS__.failed
__BOOT_NEXUS__.plan
__BOOT_NEXUS__.on(e => console.log(e))
__BOOT_NEXUS__.skip()     // preview() / dispose()
```

| URL 参数 | 作用 |
|---|---|
| `?dbn=off` | 不接管，走原生启动 |
| `?dbn=preview` | 绕过 session/daily，强制播 |
| `?dbn=diag` | 开启运行时诊断日志（`__BOOT_NEXUS__.logs`） |

## 验证状态

上版 0.9.2 已完成 530 项全量回归（529 pass / 0 fail / 1 skip）、真实 rc.5 Cordis / WebServer / Connection 服务和浏览器夹具验证；隔离 CLI 安装、最终包身份与回退结果分层记录在 [发布工程报告](docs/release-0.9.2/RELEASE-REPORT.md)。旧 `0.9.0-rc.x` 的桌面加载记录保留为历史，不替代本次原生验收。

本轮尚未执行正式原生桌面 N01–N21 音画／冷启动和真实三臂 CPU / GPU / RAM 验收，当前 desktop profile 保持原安装。历史音乐 CAS 记录针对旧 adapter；当前 owned/v2 协议指纹不同，9 项针对性反例本轮通过，非协作外部写者与跨 renderer 长期压力仍属覆盖边界。最新证据与后续验收以本轮报告为准，旧 [测试矩阵](docs/TEST_MATRIX.md)、[真实环境验收](docs/REAL_ENV_ACCEPTANCE.md)、[性能记录](docs/PERFORMANCE_BENCHMARK.md) 保留历史上下文。

## 文档

| 文档 | 内容 |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | 两插件冲突分析、合并后的状态机与字段设计、迁移规则 |
| [docs/TEST_MATRIX.md](docs/TEST_MATRIX.md) | 本候选的测试矩阵、finding 与缺口 |
| [docs/ROLLBACK.md](docs/ROLLBACK.md) | 隔离演练、正式切换与 R01–R10 回退步骤 |
| [docs/REAL_ENV_ACCEPTANCE.md](docs/REAL_ENV_ACCEPTANCE.md) | 真实验收分层：已跑 / 未跑 |
| [docs/ARCHITECTURE_REVIEW.md](docs/ARCHITECTURE_REVIEW.md) | 架构审查 |
| [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) | 安全审查 |
| [docs/SUITE-ENGINE.md](docs/SUITE-ENGINE.md) | Suite 引擎的 vendored 接入与 token 路由 |
| [CREDITS.md](CREDITS.md) | 完整来源署名与许可证 |

## 致谢

nexus 的每一帧画面都能追到三个上游仓库，**引擎、素材与设计思路都来自下面三位作者**：

| 项目 | 作者 | 这里用到了什么 |
|---|---|---|
| [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation) | **lxj5820** | 全窗口视频片头、播完淡出交还应用、素材池与随机选片 |
| [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite) | **LeeRolling** | 六幕冷启动引擎、模板／语音／音效、设置卡与身份卡 |
| [yannicksong0106/dsh-550c-boot](https://github.com/yannicksong0106/dsh-550c-boot) | **Ziyang Song** | 550C / UEG 完整引擎、开机音乐、身份卡与二维码（0.5.2，`df7d202f`） |

遇到播放问题请先看原仓库的文档与 issue。如果这个插件帮你省了事，请把 ⭐ 点给源头：

- ⭐ [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation)
- ⭐ [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite)
- ⭐ [yannicksong0106/dsh-550c-boot](https://github.com/yannicksong0106/dsh-550c-boot)

完整归属（含 550C 原稿 Voidpocket、开机音乐 Eilenese 上游 PR、授权交互 6shenhonghong9/dsh-startup-screen，以及 qrcode-generator / jsQR 的许可证）见 [CREDITS.md](CREDITS.md)。

## 许可证

[MIT](LICENSE) © 2026 zeki520
