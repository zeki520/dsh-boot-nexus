<div align="center">

<img src="docs/screenshots/brand-icon.png" width="128" height="128" alt="dsh-boot-nexus">

<h1>dsh-boot-nexus</h1>

**Nexus Studio：Animation、Suite、550C / UEG、媒体、音频与屏保的统一控制台。**

当前版本 **0.9.0-rc.1（工程候选）**。正式桌面音画、同机三臂性能和完整用户态升级／回滚尚待验收；本轮不切换正式 profile。各层结果与缺口以 [真实环境验收](<docs/REAL_ENV_ACCEPTANCE.md>)、[性能记录](<docs/PERFORMANCE_BENCHMARK.md>)、[回滚门禁](<docs/ROLLBACK.md>) 为准。

每次启动只运行一个引擎。0.8.0 将视频、Suite、550C / UEG 的配置统一放进插件详情页原有的全宽 Nexus 卡片，撤掉“设置 → 开机动画”和“设置 → 550C”两个入口。沿用原有卡片样式，顶部统一保存与预览；照片、二维码和身份字段暂存后保存，音乐资源操作即时生效。此次统一界面的验证证据见 [0.8.0 验收记录](docs/UNIFIED-UI-0.8.0.json)，既有三引擎的验收层次与待测项见 [兼容报告](docs/COMPAT-550C-0.7.0.md)。

0.8.1 在 550C 音乐导入旁增加实际音乐来源目录与“复制音乐路径”。目录按当前 `DSH_HOME` 解析为 `startup-music`；可集中存放自备音乐，再通过“导入 550C 音乐”选择文件。导入后沿用上游本机曲库（约 3.6 MB 总上限）；剪贴板受限时会选中路径并提示手动复制。

0.8.2 整理 550C 曲目管理区：曲名、时长和操作按曲目分组，隐藏内部标识，保留原曲库与即时改名、移除行为。

[![version](https://img.shields.io/badge/version-0.9.0--rc.1-7c8cff?style=flat-square)](<package.json>)
[![license](https://img.shields.io/badge/license-MIT-3fb950?style=flat-square)](LICENSE)
[![tests](https://img.shields.io/badge/tests-local_candidate-3fb950?style=flat-square)](#验证状态)
[![platform](https://img.shields.io/badge/DeepSeek%20Harness-plugin-8b5cf6?style=flat-square)](https://github.com/zeki520/dsh-boot-nexus)

[安装](#安装) · [它能做什么](#它能做什么) · [设置卡](#设置卡) · [配置](#配置) · [文档](#文档) · [致谢](#致谢) · [更新日志](CHANGELOG.md)

<img src="docs/screenshots/unified-card-080.png" width="820" alt="历史 0.8.0 Nexus 配置卡；不是 0.9.0 原生验收截图">

</div>

---

## 致谢

这个插件不是从零写出来的。开机视频的全窗口播放与淡出衔接来自 **[lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation)**；suite 六幕引擎、模板、语音与音效体系来自 **[LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite)**。第三套完整引擎来自 **[yannicksong0106/dsh-550c-boot](https://github.com/yannicksong0106/dsh-550c-boot)**（Ziyang Song，0.5.2，df7d202f）。三套引擎的原作者、许可证与资源归属均保留，详见 [完整来源署名](CREDITS.md)。

**如果你喜欢这套开机动画，请先去给原作者点 ⭐：** [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation) · [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite)。完整说明见文末[致谢与来源](#致谢与来源)。

---

## 它能做什么

- **一次只播一件事。** 片头、suite 两幕、屏保共用同一个根节点、同一个状态机、同一个时钟，不会出现两个插件抢同一层画面的情况。
- **三套引擎，择一或随机。** 原 random 保持视频/Suite 各半；random-all 在视频、Suite、550C 三者间等概率选择。550C 的完整视觉、UEG、音乐、身份卡、照片和二维码使用原组件及资源。
- **先预览，再保存。** 草稿预览不保存配置、不改变启动频率标记或原身份偏好；结束后恢复已保存的常驻服务。音乐库导入、改名、移除仍是明确标注的即时操作。
- **自包含。** suite 引擎、模板、语音与音效都随插件发布；旧插件删掉后仍然能播。
- **开箱就有画面。** 包内自带 5 段片头与 7 段屏保，**原画质**（720p–4K，共约 197 MB），首次启动自动复制到素材目录 —— 不需要你先自备视频，装完第一次开机就有动画。

---

## 安装

**本版先交付本地工程候选，不自动替换正式 0.8.2。** 源码构建和打包可独立执行：

```powershell
npm test
npm pack --pack-destination "$env:USERPROFILE\dsh-plugins"
```

完整隔离 profile 的数据、依赖、浏览器前缀键和回滚准备以 [回滚门禁](<docs/ROLLBACK.md>) 为准；在隔离完整 Desktop 核心用例、备份及双轨回滚通过前，保持正式安装。新增 profile 或换端口不等于已验证原生桌面。

候选仍保留 5 段片头、7 段屏保原素材和首次非覆盖播种；库中手动删除的种子不会自动复活。媒体通过 Studio 显式导入／重扫，不修改原素材来消除兼容问题。

---

## 设置卡

一张卡片管理全部行为，顶部工具条固定显示当前状态与版本，随时保存、预览或收起：

![设置卡工具条](docs/screenshots/settings-toolbar.png)

- 八区独立导航，保留原插件详情页的全宽卡片位置；切换分区保留草稿和可定位错误。
- 保存／撤销／重载／预览共用持久工具栏，冲突或保存失败保留当前编辑。
- 深浅主题使用局部不透明阅读表面，避免高亮壁纸穿透文字；所有 CSS 限于本卡。
- 媒体库存支持筛选、排序、网格／列表、批量草稿启用、raw 导入与显式重扫；缩略图只探测可见项、最多双并发、离开分区即取消。
- 编码名来自本地有界容器声明；分辨率、时长和缩略图来自实际浏览器媒体探测。同一校验句柄最多读取 64 KiB、512 元素、8 层，失败或身份变化显示 unknown。声明不等于成功解码或硬件加速能力。
- 配置键为 `audio.masterVolume`、`audio.videoVolume`、`audio.suiteVolume`、`audio.musicVolume`、`audio.voiceVolume`、`audio.effectsVolume` 六个 0–1 倍率（默认均为 1），以及 `audio.muted`（默认 false）；静音不抹除倍率，旧引擎淡入淡出与 duck 保留。
- 照片／QR 使用本地读取与解码，取消、超时和晚回调不复活任务；普通身份编辑先暂存后保存。
- 所有控件有可访问名称、可见焦点与 live 状态；键盘和窄容器已建立独立浏览器测试，Windows 原生 DPI 另验。

---

## 为什么需要它

两个插件单独都能工作，同时启用时不是"版本不兼容"，而是"同一时刻两个主人"：

- `#dsh-startup-root`（`z-index: 2147483000`）与 `.dshba`（`2147483647`）同时存在，animation 恒盖住 suite，但 suite 的 188 KB 运行时、音频、语音照跑；
- 两边都写 `html.dsu-lock`、caption、媒体节点，后写者覆盖先写者；
- 两边都订阅 `webserver/index-inject`，行序由订阅者激活顺序决定，插件无法仲裁；
- suite 9 秒无条件拆层，animation 15 秒才提示，9–15 秒出现两次退场；
- 三份配置（`dsh-startup.json`、`chat-wallpaper.json`、animation 的 settings 命名空间）各自认为自己是真相。

nexus 的做法：宿主侧只产出一份 plan 和一套注入行；浏览器侧只有一个根节点、一个状态机、一个时钟；旧插件必须禁用，nexus 检测到旧行时**主动让位**而不是竞速。

---

## 目录

```text
dsh-boot-nexus/
  package.json
  cordis.patch.yml          # 单 insert：id boot-nexus
  assets/icon.svg
  src/
    index.js                # Host 组合根
    shared/
      constants.js
      config-schema.js      # 默认值 / 范围 / 单位 / 依赖注册表
      audio-mix.js          # 纯函数分类增益解析
    host/
      config.js             # 规范化 / 迁移 / 乐观冲突 / 无覆盖发布
      css.js                # 关键 CSS（唯一 z-index）
      rows.js               # 4 行注入 + 幂等 + 旧哨兵让位
      assets.js             # MIME / allowlist / Range
      routes.js             # 路由 + trust fence
      asset-repository.js   # 素材身份 / 导入 / 重扫 / 校验句柄
      media-codec.js        # 有界容器编码声明
    runtime/
      00-constants.js
      10-fsm.js             # 状态机（纯函数）
      20-clock.js           # 唯一 timer/rAF 袋
      30-media.js           # video/image 适配
      39-ambient.js         # 自有壁纸 / 指针 / 退出快照效果
      40-stage.js           # 唯一 root / lock / caption / phase
      50-boot.js            # 门控、编排、交接、屏保
    client/
      index.js              # clientReady + 单一设置卡
  scripts/build-runtime.mjs # 拼 IIFE → lib/runtime.js
  lib/runtime.js            # 生成 IIFE；实际字节以当次构建记录为准
  test/                     # 行为回归；计数以冻结批次日志为准
  docs/
```

---

## 构建与测试

```powershell
npm test
```

以当前命令的实际退出码、完整输出和跳过原因判断结果；历史 76 项不是本候选的测试总数。构建保持软预算 65536 B、硬预算 98304 B，超软预算必须显式记录，不将包体积当作启动性能。

只跑构建：

```powershell
npm run build
```

检查产物：

```powershell
Get-Content lib/runtime.meta.json
```

---

## 配置

唯一文件：

```text
$DSH_HOME/dsh-boot-nexus.json
```

首次启动会从旧文件只读迁移一次：

- `$DSH_HOME/dsh-startup.json`
- `$DSH_HOME/chat-wallpaper.json`
- animation 的 `dsh-boot-animation.json` / `boot-animation.json` / `settings/boot-animation.json` 候选

迁移规则、字段默认值与范围见 `docs/DESIGN.md` §7。旧文件不会被改写；未知键保留在 `legacy.*`。

行为字段**不放进** `cordis.patch.yml`：patch 里只有 `configFile` / `mediaDir` 两个宿主路径，避免第二份真相。

设置卡顶部会直接显示以下路径，方便用户找到文件：

```text
素材目录：$DSH_HOME/boot-nexus/media
suite 引擎目录：<插件包>/assets/suite
配置文件：$DSH_HOME/dsh-boot-nexus.json
```

---

## 素材与自包含

```text
$DSH_HOME/boot-nexus/media/
  clips/    片头
  savers/   屏保
```

支持 `mp4/webm/mov/png/jpg/webp/gif/avif`。SVG、隐藏文件、链接路径和超限输入受到边界检查。0.8.2 首次枚举产生的 ID 由身份注册表保留，新增更早文件、暂时缺失、重扫和重启均不重排既有禁用引用；Unicode 规范化不同的实际文件名分别保留身份。单次导入 512 MiB、总库 4 GiB、单池 500 项；失败仅回收本次新文件。

包内包含 5 个片头 / 7 个屏保视频，首次启动只播种到上面的数据目录；之后不覆盖同名用户文件、不复活用户主动删除的文件。运行时读取数据目录，删除旧 animation 插件后 nexus 仍能播放。

suite 的引擎、模板、语音与音效已经 vendored 到插件包：

```text
assets/suite/
  lib/splash.js
  lib/assets/...
  templates/...
```

`findSuitePackage()` 优先使用这份 vendored 副本；只有它缺失时才回退到 profile 里的 `dsh-boot-suite`。所以删除旧 suite 插件后 nexus 仍能播放 suite 两幕。用户导入的 `custom-*` 模板在 `$DSH_HOME/startup-templates`，同样不随旧插件删除。

---

## 安装细节（从源码 / 离线）

以下为构建入口；本候选安装仅按 [隔离升级与回滚步骤](<docs/ROLLBACK.md>) 执行。正式切换需要原生核心验收和完整用户态备份，不直接在现有 desktop profile 试装。

从源码打包：

```powershell
npm run build
$v = (Get-Content package.json -Raw | ConvertFrom-Json).version
npm pack --pack-destination "$env:USERPROFILE\dsh-plugins"
```

同版本 tarball 可能被 pnpm 复用；演练时核对真实包 SHA、解析图和重启后加载身份，而不只看磁盘版本。CLI 包管理会处理整个 profile，保持正式 manifest、lock 与 Cordis 覆盖原样。

装完可以不解包直接验证安装产物是否自洽：

```powershell
$env:DSH_HOME = "[ISOLATED_HOME_ABSOLUTE]"
$env:DSH_PROFILE_DIR = "[ISOLATED_PROFILE_ABSOLUTE]"
node scripts/verify-installed.mjs
```

先将两个占位值换成已准备好的独立绝对路径，且该 profile 已安装待验候选。脚本强制要求两变量，不回落到正式 desktop。它以假 Cordis context 执行实际磁盘入口的 apply：注入 4 行，并核对路由、素材数量及版本；可能向指定独立 home 播种素材与配置。此脚本不代表完整 Desktop 冷启、音画或运行中加载身份验收。

回滚恢复完整一致快照：包实体、manifest、lock、Cordis 两层、Nexus 文件数据与对应 origin 的本插件前缀键；只 remove 插件不构成完整用户态恢复，详见 [回滚步骤 R01–R10](<docs/ROLLBACK.md#4-升级后检查与回退步骤>)。

### 离线/内网环境安装

`dsh plugin add` 会解析整个 profile。先在隔离副本核对所有 file／link 声明和 lock 的解析位置，再使用正常 CLI 的 offline／ignore-scripts 选项；命令及前置条件见 [隔离依赖准备](<docs/ROLLBACK.md#3-隔离profile准备与最小升级演练>)。

解析或证书错误应保留原始退出码和失败证据；不手工拼写正式 lock 的 integrity，也不把包管理成功当作安装实体、运行态和用户数据均已验证。当前 6/14 份本地 TGZ 副本已核验，另 8 份元数据复制失败、两个 link 完整快照与 browser 导出仍是独立门禁。

---

## 运行时可用的诊断

```js
__BOOT_NEXUS__.state          // arming / playing / handoff / revealed / saver
__BOOT_NEXUS__.phase
__BOOT_NEXUS__.failed
__BOOT_NEXUS__.plan
__BOOT_NEXUS__.on(e => console.log(e))
__BOOT_NEXUS__.skip()
__BOOT_NEXUS__.preview()
__BOOT_NEXUS__.dispose()
```

URL 开关：

| 参数 | 作用 |
|---|---|
| `?dbn=off` | 不接管，走原生启动 |
| `?dbn=preview` | 绕过 session/daily，强制播 |
| `?dbn=diag` | 开启运行时诊断日志（`__BOOT_NEXUS__.logs`） |

---

## 启动方式（A/B）

每次启动按 `boot.choice` 掷一次：

- `random`（默认）：约 50% 走 A，50% 走 B；
- `clip`/`animation`：只播 animation 的随机视频池，一段；
- `suite`：只播 suite 原版引擎的 `archive-warm` 第一幕 + 第二幕（默认跟随 suite 配置，可设为 `none`）。

Suite 的两幕由原引擎负责，正常结束后不追加动画池。`suiteAct2Ms=0` 表示按模板原长播放；正数才裁剪。计划构造时缺失模板可回退到 clip，并在正式计划记录原因；草稿预览不追加这条持久诊断。已经启动的 Suite 播放器故障直接交还应用，不无限重试。

八区 Studio 分别管理总览、引擎、素材、音频、屏保、身份及相关进阶项；共享草稿与持久工具条，进阶字段按区展开。启动方式、原 Suite 模板与时长、素材勾选、BGM／身份／交互／语音／转场保留；原字段值按兼容映射保存。

---

## 验证状态

当前 0.9.0-rc.1 证据入口：[测试矩阵](<docs/TEST_MATRIX.md>)、[交付报告](<docs/FINAL_DELIVERY.md>)。单测／真实隔离 Host／真实 React 与 Edge／正式 Desktop 各层分列；冻结音乐补丁后 fresh npm test：454＝453 pass／0 fail／1 skip，exit 0；[最终日志](<docs/REGRESSION-0.9.0-rc.1-final.log>)与旧批次分列。跨标签页非 CAS 数据保留仍有实证 P2 open，详见交付报告。

以下表格为对应旧版本的历史记录，**不签署当前候选原生验收**：

| 历史版本／验证项目 | 当时记录 |
|---|---|
| 0.6.2 候选单测 76/76 | ✅ 2026-11-30，0 失败、0 跳过 |
| 0.6.2 候选运行时构建 | ✅ 58726 B（预算 65536 B） |
| 0.6.2 隔离解包 Host 入口 | ✅ 版本一致、5 个片头、7 个屏保、8 条路由；假 Cordis context |
| 0.6.2 浏览器 / 桌面实机 | 待验收；Edge 启动即退出，尚未安装。详见[同步报告](docs/UPSTREAM-SYNC-0.6.2.md) |
| Desktop 实机（0.3.3：suite 两幕 + 声音 + 无第三段） | ✅ |
| 设置卡（分组面板、中文颜色、路径显示） | ✅ |
| 插件列表 / 设置卡图标（0.4.1） | ✅ 已实机确认插件卡；顶部内置配置项左图标为 DSH 固定映射，0.4.2 在摘要行加插件自带小图标 |
| 顶部设置项摘要小图标（0.4.2） | ✅ |
| suite 每步停留可调（0.4.3） | ✅ 已实现：`suiteHoldMs` 0=模板，>0 抬高每步下限 |
| 页面内预览（0.4.3） | ✅ 已实现：保存后取新 plan，dispose 重跑，不刷新页面 |
| 身份卡单独停留（0.4.4） | ✅ 已实现：`suitePopupMs` 只抬高 confirm 卡，其他步骤不动 |
| 设置卡改版（0.5.0） | ✅ 1040 / 760 / 520 px 三档宽度离线渲染通过；面板恒 #1c1f24，正文 14.2:1、说明 7.3:1 |
| 无障碍修订（0.5.1） | ✅ 93/93 控件有名称、7 个分区有 `aria-labelledby`、live region 常驻、保存中焦点不丢 |
| 版本号显示（0.5.2） | ✅ 设置卡工具条显示插件版本号 |
| 自带素材（0.5.3 / 0.5.4） | ✅ 包内 5 段片头 / 7 段屏保；0.5.4 换成原画质（197 MB）。空素材目录首次启动自动播种，单测 6 例覆盖「只播一次、删除不复活、同名不覆盖」 |
| 旧插件禁用 | ✅ 两条 insert 行均 `disabled: true` |
| 删除旧插件后自包含（0.3.4） | ✅ 临时改名 `dsh-boot-suite` / `dsh-boot-animation` 后，vendored suite 与数据目录素材仍可用 |

---

## 文档

| 文档 | 内容 |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | 两插件冲突分析、合并后的状态机与字段设计、迁移规则 |
| [docs/TEST-PLAN.md](docs/TEST-PLAN.md) | 部署步骤与逐项验收清单 |
| [docs/SUITE-ENGINE.md](docs/SUITE-ENGINE.md) | suite 原版引擎的 vendored 接入与 token 路由 |
| [docs/screenshots](docs/screenshots) | 设置卡与工具条截图、仓库图标 |

---

## 版本记录

当前源码为 `0.9.0-rc.1` 工程候选，正式安装保持 `0.8.2`；版本、测试、安装态分别取证。以下为历史变更；旧版实机记录不代表本候选验收。0.6.2 当时的 76 项测试与加载记录见 [历史同步报告](<docs/UPSTREAM-SYNC-0.6.2.md>)，本轮结果见 [测试矩阵](<docs/TEST_MATRIX.md>)。

- `0.6.1` 配音统一为机械音：`voiceFx` 缺省、空串与未知值都归一到 `robot`，新装用户与从旧 `dsh-boot-suite` 迁移过来的机器听起来一致；想关掉可在设置卡「语音与音效 → 声音效果」选「无」；
- `0.6.0` 设置卡视觉重构：深空玻璃面板与卡片化分区、开关式 checkbox、圆润 chevron 下拉、光晕滑杆与聚焦发光；表面色全部由 `color-mix` 从前景色派生，不再猜测宿主主题；
- `0.5.5` 修复新装用户 suite 六幕无人声：默认 `voicePack` 落在不存在的 `a` 包（路由 404），现在统一归一化为随包发布的 `f`；卡片里的音色选项标签同时改为「英文 F（默认）/ 日文 1–5」；
- `0.5.4` 自带素材改为原画质：不再转码，直接打包 720p / 1440p / 4K 原片（197 MB，安装包约 256 MB）；
- `0.5.3` 包内自带默认素材：5 段片头 + 7 段屏保（720p / 1080p，共约 42 MB），首次启动复制到素材目录并写入 `.bundled-media.json` 标记，之后不再重复播种、也不复活用户手动删掉的文件；
- `0.5.2` 工具条显示插件版本号，补齐 MIT 许可与可移植的安装校验脚本；
- `0.5.1` 无障碍与审查修订：93 个控件全部有可访问名称、常驻 live region、保存期间焦点不丢失、控件边界与非文本对比度达标、渲染异常有兜底卡片；
- `0.5.0` 设置卡改版：近不透明分组面板、两列字段网格、吸顶工具条（状态/版本/保存/预览/收起）；
- `0.4.5` 修复保存后 suite 字段被 POST 响应清空、预览结束后黑屏不自动退出；
- `0.4.4` 新增身份卡单独停留（`suitePopupMs`）；
- `0.4.3` 新增 suite 每步自动停留（毫秒）与页面内预览；
- `0.4.2` 在顶部设置项摘要行加 18px 小图标；
- `0.4.1` 修复设置卡 suite 生效配置回显，manifest 图标改用 128px；
- `0.4.0` 加入 64/128/256 图标与设置卡图标。

设计与冲突分析见 [docs/DESIGN.md](docs/DESIGN.md)，部署与验收见 [docs/TEST-PLAN.md](docs/TEST-PLAN.md)，suite 引擎接入见 [docs/SUITE-ENGINE.md](docs/SUITE-ENGINE.md)。

---

## 致谢与来源

nexus 的每一帧画面，几乎都能追到这两个仓库：

| 项目 | 作者 | 这里用到了什么 | Star |
|---|---|---|---|
| [dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation) | **lxj5820** | 全窗口视频片头、播完淡出交还应用、素材池与随机选片 | [⭐ 去点](https://github.com/lxj5820/dsh-boot-animation) |
| [dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite) | **LeeRolling** | 六幕冷启动引擎、模板 / 语音 / 音效、设置卡与身份卡 | [⭐ 去点](https://github.com/LeeRolling/dsh-boot-suite) |

nexus 做的是把它们合到同一层画面里：一个根节点、一个状态机、一个时钟、一份配置、一张设置卡。**引擎、素材与设计思路都来自上面两位作者的开源工作**，遇到播放问题也请先看原仓库的文档与 issue。

如果这个插件帮你省了事，请把 ⭐ 点给源头：

- ⭐ [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation)
- ⭐ [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite)

---

## 许可证

[MIT](LICENSE) © 2026 zeki520
