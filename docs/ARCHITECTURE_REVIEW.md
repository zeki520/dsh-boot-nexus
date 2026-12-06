# Nexus Studio 架构评审与冻结合同

状态：在设计基线之上同步当前工作树的源码合同。本文记录模块边界与实现保证，测试、正式加载、原生演出和回滚验收分别取证；源码或测试文件存在不构成 REQ pass。Phase0 与备份历史保留于[配置兼容合同](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)第8–9节，本次未重跑这些历史操作。DSH 宿主和 pristine 上游文件仍为集成边界。

## 深模块与唯一写者

| 模块 | 当前职责与写入边界 | 源码锚点 |
| --- | --- | --- |
| Config model / repository | 共用 schema、默认值、校验、normalize、迁移和恢复；repository 串行保存并拥有 Nexus JSON 的代际发布 | [字段真源](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/config-schema.js#L15>)、[repository](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L394>) |
| Playback session | 单一 owner、FSM、频率、临时预览、屏保和终止；stage、renderer、clock、ambient 的资源随 owner 释放 | [session](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L100>)、[release](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L550>) |
| Ambient owner | 只拥有壁纸、屏保指针、提示和退出快照，不改宿主表面或原生媒体 | [ambient](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L6>) |
| Studio / 550C adapter | Studio 管理草稿与保存状态；adapter 校验原字段、执行逐键读回与补偿事务，显式曲库编辑即时写原 storage | [storage 事务](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L32>)、[defaults](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L121>) |
| Asset / seed history | 素材身份与播种历史各自验证目录并调用 marker 代际发布器；不把 marker 发布等同配置 repository | [素材 marker](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/asset-repository.js#L130>)、[播种 marker](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/seed.js#L119>) |

实现文件归属不代替复审：独立审查按 finding ID 核验，需求矩阵与发布门禁继续由整合者维护。

## 外部契约 v1（沿用接口，补充当前边界）

1. 配置 GET 继续兼容 config/media/paths/digest，并增量提供 schema、defaults、capabilities；路由前缀以现有 ROUTE_BASE 为准。
2. 配置 POST 接受 `{config, expectedDigest?}`。旧客户端可省略摘要，但仍受 repository 原始文本冲突检测；写失败不将提交草稿确认为新的内存 baseline。参见[保存与冲突](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L421>)。
3. 预览 POST 接受 `{config, engine?, preview?}`，返回 `{ok:true, plan}`；只校验、normalize 和建临时 plan，不调用配置保存或迁移。body 中的 `engineSettings` 被明确拒绝，照片、QR 与曲库内容留在浏览器。请求上限为65536字节，与 runtime 构建软预算是两回事。参见[预览规划](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js#L339>)、[body 上限](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js#L71>)、[预览路由](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/routes.js#L248>)。
4. `window.__BOOT_NEXUS__.preview({config?, plan?, engineSettings?, engine?, preview?, ephemeral?})` 返回 `Promise<{started:boolean, reason?:string}>`。单调 epoch、AbortController 和10秒请求期限只接纳最新请求；dispose/pagehide 取消待处理请求。实际预览强制使用临时 owner。参见[预览协调器](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L25>)。
5. `window.__DBN_PREVIEW__` 保留同签名入口；已保存 `enabled=false` 仍允许显式预览，正式 enabled 不随之改变。预览经 revealed 收尾时释放临时 owner，仅在 saved plan 启用时恢复常驻服务；dispose/pagehide 按终止释放处理，不重建服务。临时播放不写 session/day 标记。参见[显式预览门禁](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L100>)、[恢复与频率](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L277>)、[全局预览入口](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L687>)。
6. 550C 外层 frame 在临时模式等待带 source/origin/ns/v/nonce 校验的 init，再接收内存 `engineSettings` 与 audioMix。storage facade 对未覆盖键只读 fallback，set/remove 只进 Map；派生 UEG 的照片与 QR 也读该 facade。参见[内存 facade](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js#L150>)、[init 校验](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js#L240>)、[嵌套 UEG 读取](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs#L364>)。
7. `createNexus550cSettings` 的 defaults/validate 供草稿校验与重置；defaults 仍携带现有曲库而非清库。import/rename/remove 属于显式即时编辑，保留原键、base64、索引和 track ID；试听不等于选为当前曲目。参见[无写入校验](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L103>)、[保曲库 defaults](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L121>)、[即时曲库与试听](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L246>)。

## 预览诊断例外：限定路径修复回归

此前source-observed的Suite fallback持久诊断缺口已有实际RED→修复回归：[回退守卫](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:287>)现为`if (!ephemeral) diag(...)`，仅抑制临时预览走Suite→clip回退时的这条持久诊断。[真实隔离Host回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs:78>)在apply完成后读取diag原始字节，POST缺失Suite模板的预览，断言ephemeral=true、clip回退及act1-not-found，随后比较diag字节不变与config digest不变。父侧回传新用例实际RED后修复，邻近Studio routes组合共38 tests＝37 pass、0 fail、1 skip、exit0；本次仅核读源码/断言与文件SHA，未重跑。其他apply/runtime诊断不在此覆盖，仍保留其持久日志行为；此结果不证明preview全局零I/O，也不关闭完整持久写入隔离验收。命令、skip与身份详情集中于[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。

## 配置与 marker 的代际发布

配置保存同时比较可选 expectedDigest 和 repository 记录的原始 UTF-8 文本（包括空白/排版变化）。读到外部赢家时返回409并采纳可读赢家；提交草稿仍由调用方保留。成功发布后才更新 state、baselineRaw 与 digest。参见[repository 保存序列](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L421>)。

配置发布使用独占 `wx`、0600 候选；将 canonical rename 为 previous 后复核其原始文本，再用 `fs.link(candidate, canonical)` 发布。EEXIST 表示已有赢家；恢复也只用不覆盖已有名称的 link。发布或恢复故障保留 draftPath/previousPath；恢复自身失败记录 CONFIG_RESTORE_FAILED、cause 与 recoveryError。缺少硬链接能力时前置报错，不退回 rename 覆盖。参见[配置 capture/link](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L471>)。

canonical 缺失且发现 `.tmp-*` / `.previous-*`，或恢复目录扫描失败时，阻止默认写入、迁移和保存；保留工件并等待明确恢复，不自动挑选一代。配置读失败、坏 JSON 备份失败和未来 schema 同样保留保护状态。参见[读取与恢复门禁](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L347>)。

marker 使用独立的 publishGeneration：校验受限普通文件与目录，capture 后复核 expected，再以 link 发布/恢复；缺失 canonical 时检查32位十六进制 `.tmp` / `.captured` 工件。调用者各自串行化。配置与 marker 共享 capture/link 原则，但没有复用同一个写函数。参见[marker 恢复检查](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js#L9>)、[marker 发布](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js#L26>)。

保证范围止于上述路径代际与不覆盖发布。旧可写 FD 持续写入的跨进程事务性、文件/目录掉电耐久性以及浏览器/host 跨存储崩溃原子性仍是边界；正式文件系统故障恢复与原生回滚须另行验收。

## 音频、默认值与原生存储

audio 共7个字段：masterVolume、videoVolume、suiteVolume、musicVolume、voiceVolume、effectsVolume 六个 ratio 默认均为1，muted 默认为false。静音只令有效 master 为0，六个持久数值和原生偏好继续保值；解除静音恢复原乘数。boot/saver 原音量只在 plan 中乘 video gain 一次，Suite 在原增益链外叠乘 Suite 与对应子通道，550C 在派生播放端叠乘 music/voice。参见[7项音频默认值](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/config-schema.js#L18>)、[有效增益](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/audio-mix.js#L5>)、[plan 乘数](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L323>)、[Suite 组合](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite.js#L232>)、[Suite 输出端](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite-audio.js#L19>)、[550C 输出端](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs#L39>)。

`media.avoidRepeat` 默认明确为false；旧配置缺省不隐式开启去重。550C 单曲与总曲库上限仍为3774464原始字节（3686×1024，base64之前），格式、键空间和 track ID 未迁移；实际可解码格式仍须通过 sniff、canPlayType 与 metadata。上游 Chrome 配额注释不是本机 DSH 配额实测。参见[avoidRepeat 默认值](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/config-schema.js#L59>)、[原键与容量](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/music.js#L33>)、[导入提交](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L184>)。

## 生命周期与环境效果不变量

正式运行最多一个 owner、一套 stage/engine 媒体。session/day 门禁只跳过片头，仍建立已启用的屏保/壁纸常驻服务；所有 saver→revealed 路径释放媒体、遮罩和滚动锁，terminal/dispose 幂等，旧异步结果不复活。隐藏时退出活跃片头/屏保并清理环境效果，恢复可见后重建壁纸并重新计 idle；pagehide 终止 owner。参见[常驻初始化](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L132>)、[可见性与释放](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L519>)。

- 壁纸由 ambient 独占 image/color/opacity 节点，固定 z=-1、pointer-events:none；只透过透明宿主表面可见，不修改宿主背景、主题 token 或全局聊天样式。图片失败释放自有资源。参见[壁纸边界](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L44>)。
- 屏保指针仅在自有根层绘制 ripples/attract/lens；random 每次进入择一，none 不创建装饰。最多12个 mark、一个合并 rAF，输入停后停帧；提示可独立于指针显示。reduced-motion 为on或auto命中时关闭动态装饰。指针被装饰消费时保持屏保；其余活动唤醒。参见[动效偏好](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L87>)、[提示与指针](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L114>)、[帧与节点上限](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L148>)、[唤醒输入](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L496>)。
- pointerdown/keydown/touchstart 退出前，同步捕获仍存在的真实媒体，然后立即唤醒并释放播放/滚动锁。退出效果仅用自有快照：两张 canvas 各不超过1280×720，particles 16×9、fall 12列、glitch 14行，每帧至多144次片块绘制，650ms淡出、750ms独立期限；隐藏、dispose、reduced-motion 或异常立即清理。无复制播放、新 fetch、像素读回或 data URL。参见[捕获后唤醒](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L496>)、[break owner](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L207>)。

上述是源码可追溯的工作量与生命周期界限，真实 GUI 合成、音频听感、GPU/内存表现和帧率仍须实测。Animation video、Suite 原幕次/模板、550C/UEG 原流程与 random/random-all 原语义继续保留；4K/AV1 支持仅按真实浏览器探测和解码结果报告。

## 设计取舍与发布门禁

暂不迁移550C曲库到文件系统；浏览器真实 origin 备份和配额证据仍有缺口。schemaVersion 当前为2，仅在真实迁移需要时升级；当前包候选为0.9.0-rc.2，核心真机与回滚门禁通过前不标稳定0.9.0。主会话回传当前构建engine 327059 B／13 parts／86 verifiedFiles，runtime 87401 B（软预算65536 B warning、硬预算98304 B内）；该体积记录不证明性能，tarball SHA与安装/加载身份仍待回传。

Phase0 备份记录继续保留8份 METADATA_UNSUPPORTED 未落盘、2个 link 安装入口 PATH_RESTRICTED，以及 browser、完整依赖离线重放、原生升级与回滚未验收状态；定向测试报告不提升为整条 REQ 通过。

## Q-AMBIENT-CROP-01独立closure补录

统一自动化后续增量：父侧fresh `npm test`已回传exit0，433 tests＝432 pass、0 fail、1 skip；PM已核对[最终日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1.log:453>)的计数与SHA，完整身份及初次失败历史见[矩阵第8.4/8.5节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。这是自动化整合批次通过，不提升为正式GUI/native、三臂性能或双轨回滚验收；runtime软体积预算warning仍保留。

Q-AMBIENT-CROP-01为独立closure有限pass：[当前cover裁剪](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js:236>)按媒体内在尺寸与视口计算居中source rect，再以9参数drawImage同步捕获；[捕获后立即wake](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:496>)保持capture在renderer仍attached时恰好一次，随后wake并dispose媒体。三原RED对应portrait video、ultrawide video、portrait image的source rect分别为[0,656.25,1080,607.5]、[640,0,1280,720]、[0,546.875,900,506.25]。父侧四文件定向回归59/59、exit0；原reviewer零编辑fixture独立复测23/23、exit0。该crop指屏保退出快照的cover构图，不是identity照片编辑器；裁定只到source/VM/Canvas API几何及资源释放，不涵盖GPU、真实像素、声卡、Desktop或整包。详见[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)的命令、时长、范围与SHA。
