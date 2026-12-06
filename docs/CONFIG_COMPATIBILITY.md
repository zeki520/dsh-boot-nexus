# Nexus Studio 配置与用户数据兼容合同

历史基线：2026-12-05；本次同步当前工作树源码合同。状态：实现边界、历史证据与待验收清单分别记录。0.8.2结果见[验收矩阵](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)，不挪作候选兼容通过。源码/测试文件存在或他人定向reported-green不构成REQ pass。需求：REQ-CONF-01至06、REQ-PREV-01至03、REQ-AUDIO-03、REQ-ID-01、REQ-ROLL-01。

## 1. 版本、真源与写入边界

- 包候选为0.9.0-rc.2；schemaVersion只有实际迁移需要时升级，不随包版本机械修改。保留旧0.8.2和legacy读取能力。
- ConfigRepository拥有Nexus JSON的normalize、读取恢复、digest/raw冲突检测、写序列化与capture/link代际发布；Studio拥有draft/saved/effective和UI校验；550C adapter拥有原storage补偿事务；Preview只使用内存plan/facade。
- 单一schema是已知字段默认值、类型/范围校验和UI描述的共用真源；实际描述以CONFIG_FIELDS为准。每字段是否连到UI与runtime消费仍须逐项验收，保留字段不算功能实现。
- 原配置路径、mediaDir、DSH_HOME可以覆盖，按有效配置列出真实绝对路径后备份。默认名只是默认值，不推断用户当前路径。

来源：[架构合同](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ARCHITECTURE_REVIEW.md>)、[当前字段真源](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/config-schema.js#L15>)、[当前repository](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L394>)。本次新增源码锚点均来自实读工作树；第8–9节保留Phase0历史路径和当时结果，未作本次加载态证明。

## 2. 数据域与保留不变量

| 域 | 位置/形式 | 必须保留 | 本轮备份/风险 |
| --- | --- | --- | --- |
| Nexus JSON | 实际configFile，默认DSH_HOME/dsh-boot-nexus.json | 0.8.2字段、media禁用集合、extensions、legacy、真实默认语义 | 默认JSON已备份；本轮E0路径续查见第8节，加载态仍待验 |
| 旧配置/模板 | 实际legacy来源、startup-templates/custom-* | 旧文件只读、迁移幂等、用户模板同ID优先且读/列表一致 | 原Suite JSON与custom完整目录已补快照并核对SHA；见第8节 |
| 文件媒体 | 实际mediaDir，默认boot-nexus/media | 原件字节、启用状态、用户删除意图 | 默认media已备份；隐藏marker同存 |
| 播种marker | media根.bundled-media.json | 已播种及已删除项目不自动复活 | 已包含于媒体快照 |
| 音乐源目录 | DSH_HOME/startup-music | 源文件不删除，真实路径/空目录保留 | 快照为空目录；不是浏览器曲库 |
| 550C偏好 | GUI origin localStorage：mode/scheme/splash-ms:* | 原键名、值与默认含义 | 真实origin导出缺口 |
| 身份/照片/QR | 同origin dsh-550c-boot:login*，含login-card:* | 用户ID/文本/本地图像/QR，最长400字符规则 | 尚未导出；全程本地 |
| 550C曲库 | 同origin dsh-550c-boot:bgm:* | index、data:ID原始base64、current、enabled、volume、fade、track ID | 尚未导出；文件备份不覆盖 |
| 频率与运行状态 | 原session/day持久合同及内存owner | 正式播放语义保留；预览不消费/改写 | 专用隔离夹具测试，勿清正式origin |
| 无关插件 | 其他storage键/其他配置与文件 | 原值原路径，无误清理/批量重置 | 回滚只恢复本插件前缀和明确变更集 |

浏览器键事实来自[上游音乐存储](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/music.js#L33>)、[上游身份存储](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/login.js#L31>)、[上游模式存储](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/client.js#L23>)。原86文件保持pristine，派生能力走集成层。

### 2.1 当前schema与音频保值

schemaVersion当前为2。新增audio共7项：六个unity数值加一个静音开关；读取旧缺省值保持原生响度，保存时按schema严格校验。来源：[audio字段真源](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/config-schema.js#L18>)、[播放乘数](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/audio-mix.js#L5>)。

| 字段 | 默认值 | 类型/范围 | 保留语义 |
| --- | --- | --- | --- |
| audio.masterVolume | 1 | number，0..1 | 总乘数 |
| audio.muted | false | boolean | 仅把有效master置0，六个数值保值 |
| audio.videoVolume | 1 | number，0..1 | video子通道乘数 |
| audio.suiteVolume | 1 | number，0..1 | Suite整体乘数 |
| audio.musicVolume | 1 | number，0..1 | 原生配乐子通道乘数 |
| audio.voiceVolume | 1 | number，0..1 | 原生语音子通道乘数 |
| audio.effectsVolume | 1 | number，0..1 | 原生音效子通道乘数 |

有效master为muted ? 0 : masterVolume，各通道再乘对应ratio。boot/saver的原volume只在临时runtime plan中乘video一次；Suite还叠乘suiteVolume，保持其原包络、bus与源音量；550C在派生输出端应用music/voice，不改原localStorage偏好。静音与解除静音不重置各滑杆、选曲、原生volume/fade或已保存值。来源：[plan增益投影](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L323>)、[Suite乘数组合](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite.js#L232>)、[Suite增益链](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/suite-audio.js#L19>)、[550C派生增益](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs#L39>)。

`media.avoidRepeat`默认明确为false；旧配置缺省不隐式改为true。未知顶层及audio/boot/saver/wallpaper/media/advanced字段仍归档到extensions，保留既有兄弟扩展；同名新未知字段优先。来源：[avoidRepeat默认值](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/shared/config-schema.js#L59>)、[未知字段归档](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L182>)。

### 2.2 音乐格式与曲库容量未迁移

单曲与总曲库使用同一3774464原始字节上限（3686×1024，base64之前）。继续使用 `dsh-550c-boot:bgm:index`、`data:ID`、`current`、`enabled`、`volume`、`fade` 原键空间，保留base64、索引字段与track ID；startup-music文件目录仍不是浏览器曲库。上游Chrome配额注释只属于来源说明，本机DSH真实quota仍待测。来源：[原存储键与容量](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/music.js#L33>)。

导入仍识别MP3/WAV/OGG/FLAC/M4A，并以magic、canPlayType和metadata确认当前环境可解码；不凭扩展名保证格式支持。metadata返回后重读index与总bytes，再以逐键读回/补偿事务提交音频、index、首次current和enabled。显式import/rename/remove即时写原storage；defaults/validate与只试听不迁移或清空曲库，试听不写current。来源：[导入容量与事务](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L184>)、[保曲库defaults](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L121>)、[曲库编辑与试听](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/client/550c-adapter.js#L246>)、[原生试听入口](<F:/dsh插件工作区/_work/nexus-550c-20261203/assets/550c-upstream/src/music.js#L749>)。

## 3. 配置导入、导出与reset冻结补充

主会话2026-12-05 22:21:57冻结以下合同；产品实现与实际fixture结果另记。

```json
{
  "format": "nexus-studio-config/v1",
  "exportedAt": "2026-12-05T14:21:57.000Z",
  "config": {
    "schemaVersion": 2,
    "extensions": {},
    "legacy": {}
  }
}
```

上例是结构示意，config实际包含完整Nexus JSON及extensions/legacy；exportedAt在导出当时生成。此格式明确不含浏览器身份、照片、QR、曲库音频，也不是完整备份。

- 导入接纳同format封装或旧裸config；先在内存解析、校验、normalize，再更新草稿；未知字段保存在extensions。format不识别、对象形状/大小/类型异常时给字段级错误与摘要，当前草稿和磁盘保留。
- 导入和预览零持久写；保存仍走digest/CAS。文本/JSON视为数据，不执行HTML/脚本/链接。
- 模块reset只把该模块已知配置设为defaults，并清除该模块550C草稿到默认；全局reset仅覆盖所有已知配置默认值。两者均编辑draft，保曲库、源素材、未知extensions与legacy。
- reload先保留可撤销draft；保存快照携带editRevision和expectedDigest；导入/reset之后的dirty、撤销与有效runtime显示必须真实。

## 4. 普通保存与跨存储补偿

1. 捕获提交时config、550C staged字段、saved baseline digest和editRevision；更新后续编辑不改提交快照。
2. 在浏览器先执行550C adapter原事务，保存逐键journal；拒写/配额/读回不一致立刻回滚并报告真实失败，host保存不继续。
3. host校验可选expectedDigest及原始UTF-8文本代际；冲突返回409。正常流程独占写候选、rename捕获旧代并复核，再以不覆盖已有名称的link发布；只有成功发布才推进host提交baseline/digest。外部可读赢家可被采纳，但不将草稿误报为保存成功。
4. host失败或409时，使用journal补偿浏览器旧值；draft保留用于用户再编辑/重新合并。回滚也失败时明确partial-failure及受影响字段，不显示已保存。
5. 成功只确认提交快照；如保存期间发生后续编辑，界面仍dirty并保留新编辑。跨窗口写入以host真实摘要冲突为准，不静默覆写。

此设计是带补偿的跨存储写入，不宣称崩溃原子事务。浏览器写成后进程立即终止、尚未得到host结果的崩溃窗口仍需故障测试及恢复说明；不得通过重置用户存储掩盖差异。多个窗口共享browser storage还需实测补偿是否覆盖其他窗口新值，作为独立复审重点。

配置body沿用64KiB限制，与runtime构建64KiB软预算区分；照片/QR/音频内容仅在浏览器内存engineSettings与临时storage使用，不混入host JSON请求。

### 4.1 raw capture/link与恢复界限

ConfigRepository串行处理自身save队列。除可选expectedDigest外，还以baselineRaw比较磁盘原始UTF-8文本，故仅空白/格式变化、外部替换或删除同样触发409；可读的外部赢家被采纳，调用方草稿不被确认保存。只有发布成功后才推进state、baselineRaw与digest。来源：[repository代际状态](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L394>)、[冲突与保存](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L421>)。

配置写者先确认fs.link能力，再创建同目录随机128位后缀候选，使用wx独占写入和0600模式；已有canonical先rename捕获为previous，读回复核expectedRaw，再以link发布候选。EEXIST返回409而不覆盖赢家。失败恢复同样使用link；恢复也失败则带CONFIG_RESTORE_FAILED、cause/recoveryError，并保留draftPath/previousPath供明确恢复。只清理本次确实拥有的工件。来源：[配置capture/link实现](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L471>)。

canonical为ENOENT时扫描 `.tmp-*` / `.previous-*`；有遗留代际或扫描失败即阻止默认写入、legacy迁移和后续保存。读失败、坏JSON且备份失败、未来schema也进入写保护；未自动选代或删除恢复工件。来源：[重启恢复门禁](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/config.js#L347>)。

素材身份和播种marker另用publishGeneration，并非调用配置写函数。该helper验证普通文件、nofollow/inode与读取稳定性，调用者在关键步骤验证目录；capture后复核expected，再以不覆盖的link发布或恢复。canonical缺失时检查 `<32hex>.tmp` / `<32hex>.captured`；遗留或扫描错误阻止首次发布。来源：[marker恢复检查](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js#L9>)、[marker发布器](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/generation-publication.js#L26>)、[素材调用者](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/asset-repository.js#L130>)、[播种调用者](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/seed.js#L119>)。

这些保证限于路径代际捕获、复核与不覆盖发布。持旧可写FD的不合作进程持续写入仍有事务边界；没有文件/目录fsync掉电耐久协议，掉电、浏览器/host跨存储崩溃窗口与正式环境恢复继续开放。源码中的能力检查和定向夹具不是正式文件系统或整机回滚验收。

## 5. 预览隔离合同

- POST preview只校验、normalize/建plan，不调用JSON保存、迁移或媒体写入；临时播放排除频率写入。enabled=false允许显式预览但原enabled不变；body中的engineSettings返回422。来源：[host预览入口](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js#L339>)。
- engineSettings只进入内存与真实550C外层frame；临时facade原键只读fallback，所有set/remove只写内存，嵌套UEG读取同一facade。
- 原生曲库import/rename/remove仍即时写入原storage，UI明确标注；这类用户操作与播放预览隔离。只试听/切引擎/结束预览不改选中/频率等用户值，除非用户显式执行原即时编辑。
- 预览生命周期由最新epoch/owner控制；经revealed收尾时销毁临时facade与媒体，并仅恢复启用的saved plan常驻服务。dispose/pagehide按终止释放处理，不重建服务。

### 5.1 owner与环境效果的当前限制

预览协调器使用最新epoch、AbortController及10秒请求期限；显式临时播放可越过enabled=false而不改变保存值。临时owner经revealed收尾时先释放资源，再仅为启用的saved plan重建常驻服务；dispose/pagehide只做终止释放。session/day写入均排除ephemeral。source/origin/ns/v/nonce通过校验后，550C外层frame才接收草稿并启动；set/remove只进内存Map，嵌套UEG照片与QR读同一facade。来源：[预览协调器](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L25>)、[恢复与频率写入保护](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L277>)、[临时storage](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js#L150>)、[frame消息校验](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/host/550c-routes.js#L240>)、[UEG读取来源](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-550c.mjs#L364>)。

壁纸、指针和break只属于当前ambient owner。壁纸节点固定z=-1、pointer-events:none，投影image/color/opacity，只透过透明宿主表面可见；不重涂宿主聊天表面。指针仅在屏保自有根层绘制ripples/attract/lens，random每次选择其一、none无装饰；最多12个mark与一个合并rAF，停输入后停帧，hint可独立显示。来源：[壁纸作用域](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L44>)、[屏保提示与指针](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L114>)、[节点与帧上限](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L148>)。

break仅在pointerdown/keydown/touchstart退出时、媒体释放前同步抓取当前真实画面，随即唤醒并释放播放/滚动锁。两张自有canvas各≤1280×720；particles为16×9块、fall为12列、glitch为14行，每帧最多144次片块绘制；650ms淡出且750ms独立期限兜底。隐藏、dispose、reduced-motion或异常清理快照、帧、期限与监听器；不复制播放、不发新请求、不做像素读回/data URL。来源：[捕获后立即唤醒](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L496>)、[break资源所有权](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L207>)。

隐藏时退出当前演出/屏保并清理环境效果，恢复可见后重建壁纸并重新计算idle；pagehide终止owner。动态效果遵循reduced-motion，源码边界不等于真实GUI可见性、GPU/内存表现、音频听感或帧率通过。来源：[动效偏好](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js#L87>)、[可见性与dispose](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js#L519>)。

### 5.2 Suite fallback诊断例外：限定修复回归

此前source-observed的Suite fallback持久诊断缺口已有实际RED→修复回归：[回退守卫](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/index.js:287>)现为`if (!ephemeral) diag(...)`，仅抑制临时预览走Suite→clip回退时的这条持久诊断。[真实隔离Host回归](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs:78>)在apply完成后读取diag原始字节，POST缺失Suite模板的预览，断言ephemeral=true、clip回退及act1-not-found，随后比较diag字节不变与config digest不变。父侧回传新用例实际RED后修复，邻近Studio routes组合共38 tests＝37 pass、0 fail、1 skip、exit0；本次仅核读源码/断言与文件SHA，未重跑。其他apply/runtime诊断不在此覆盖，仍保留其持久日志行为；此结果不证明preview全局零I/O，也不关闭完整持久写入隔离验收。命令、skip与身份详情集中于[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。

## 6. 兼容与故障用例清单

| Case | 夹具/触发 | 必查结果 | 当前结果 |
| --- | --- | --- | --- |
| C01 | 原0.8.2正常配置→候选读取保存→重启 | 语义/启用池/模板/identity/music一致 | not-run |
| C02 | legacy各原来源→迁移两次 | 旧文件SHA不变、结果幂等、未丢扩展 | not-run |
| C03 | 顶层与各嵌套未知字段、extensions/legacy混合 | read→edit→write→restart逐域对照，合并冲突有规则 | not-run |
| C04 | 损坏JSON且copy EIO | 原坏字节留存，默认值只在内存，备份状态准确 | Q-DATA-01 baseline；Task1报告定向green，独审pending |
| C05 | ENOENT、遗留代际、恢复扫描错误与EACCES/EIO | 仅无遗留且扫描成功的真正缺失可初始化；其余保原工件并阻止迁移/保存 | not-run |
| C06 | wx/capture/link失败、EEXIST赢家、恢复失败、磁盘满 | 不覆盖赢家、不推进草稿baseline；错误与保留恢复工件可核验 | not-run |
| C07 | 550C任意第N键拒写/配额满/读回不一致 | 旧值全部恢复；失败可见；未触发host写 | not-run |
| C08 | host500/409、补偿自身失败、两窗口并发 | 成功补偿或明确partial-failure；draft保留 | not-run |
| C09 | 保存中修改/重复保存/回包乱序 | 新draft保留，状态仍dirty，不由旧包覆盖 | not-run |
| C10 | preview成功/error/timeout/cancel与UEG嵌套 | JSON/频率/browser所有真实键前后相同 | not-run |
| C11 | 用户删默认媒体、marker存在、重新apply/升级 | 删除不复活、自定义原件不覆盖 | not-run |
| C12 | custom同ID覆盖bundled、覆盖media/config路径 | 列表/读取用户优先；只触及记录的真实目录 | not-run |
| C13 | 3774464字节±1、base64与browser quota异常 | 单曲/总量按原始bytes判断；错误保旧值/ID | not-run |
| C14 | 配置v1/裸旧对象/坏format/未知字段/超限导入 | 仅草稿变化、无执行/上传；导出不含私有媒体 | not-run |
| C15 | 模块/全局reset、undo/reload | 未知扩展/legacy/曲库/源媒体保留；仅已知draft重置 | not-run |
| C16 | 候选改动后回退0.8.2包与数据快照 | 0.8.2实际加载后旧数据完整可用，其他插件无差异 | not-run |
| C17 | 旧配置缺省audio、六滑杆、mute来回切换 | 六数值默认1/muted=false；静音保值，原生偏好与输出乘数分别核对 | not-run |
| C18 | media.avoidRepeat缺省/false/true读取保存重启 | 缺省仍false，显式值保留，实际池选择语义对照 | not-run |
| C19 | 仅格式外改、独立repository并发、发布/恢复失败后重启 | raw冲突409；不覆盖赢家；缺失canonical与遗留代际阻止默认写/迁移 | not-run |
| C20 | saved/draft环境效果、reduced-motion、隐藏/恢复、反复dispose | 自有DOM/帧/监听器有界且释放；无持久写；真实GUI可见性和性能另测 | source/VM相关子路径有限closure；真实GUI/性能not-run，见第10节 |
| C21 | Suite预览构建失败→clip回退 | 对照diag日志及所有持久写边界；零持久化合同逐项取证 | 父侧实际RED→修复后diag字节/digest回归；其余写边界待验，见第5.2节 |

原测试锚点：[配置测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config.test.mjs>)、[550C设置测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/550c-settings.test.mjs>)、[统一卡测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/unified-card.test.mjs>)。已出现的Task1新增锚点为[配置repository测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/config-repository.test.mjs>)与[Host Studio测试](<F:/dsh插件工作区/_work/nexus-550c-20261203/test/studio-host.test.mjs>)；后续新增测试按实现记录。

### Task1局部结果（主会话报告）

2026-12-05 22:41:19主会话报告：配置7+3项RED10 fail后GREEN18/18；Host3项RED404/200CAS/404后GREEN；联合config/routes29/29、751.5529ms、exit0。保护读/备份失败原字节、CAS/外部edit/writefail恢复、normalize保media/advanced未知扩展；schemaVersion2保留。GET增量schema/defaults/capabilities、draftPreview=true/mediaImport=false；临时Suite内存会话最多8个，TTL300000ms、frame子路径隔离。

这为C03–C06、C08的Host侧与C10的plan侧提供定向reported-green，不等于整条case通过：browser事务/多窗口/preview写频率/实际UEG和升级回退尚需端到端及独立复测。原始命令、输出工件SHA由整合者补链；PM没有重跑，不把他人报告当本人实测。

## 7. 通过门槛与open项

所有C01–C21必须连到同候选SHA与具体断言；private媒体内容只保存在本地测试/备份中。实际路径/模板的E0盘点与Suite文件快照已补（见第8节），但真实browser域、进程额外覆盖、完整依赖重放、跨窗口补偿及崩溃窗口仍未验证，完整用户态回滚保持open。最终结果回填本表并由独立复审复核，详细回滚步骤见[回滚runbook](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md>)。

本次文档同步只证明所列源码合同已追溯；未运行产品构建、产品测试、原生演出、升级或回滚，未将历史局部测试提升为整条case或REQ通过。第8–9节历史内容原样保留：8份METADATA_UNSUPPORTED未落盘、2个link安装入口PATH_RESTRICTED、browser导出与native回滚仍未验收。

## 8. Phase0续查：实际路径与完整Suite数据（E0，2026-12-05）

- [正式覆盖层:544–545](<C:/Users/97292/.dsh/profiles/desktop/cordis.patch.yml#L544-L545>)只有boot-nexus的disabled:false，没有configFile/mediaDir；[已安装bundle:12–14](<C:/Users/97292/.dsh/profiles/desktop/node_modules/dsh-boot-nexus/cordis.patch.yml#L12-L14>)也未设置路径。此为磁盘配置结论，不外推为进程环境或额外--patch已验证。
- [已安装入口:137–161](<C:/Users/97292/.dsh/profiles/desktop/node_modules/dsh-boot-nexus/src/index.js#L137-L161>)从DSH_HOME或用户默认home计算路径。[持久诊断:1–3](<C:/Users/97292/.dsh/dsh-boot-nexus-diag.log#L1-L3>)记录2026-12-05T09:45:34Z apply0.8.2：home=C:/Users/97292/.dsh，config=C:/Users/97292/.dsh/dsh-boot-nexus.json，media=C:/Users/97292/.dsh/boot-nexus/media；不是当前内存加载身份或native实测。
- [原Suite配置](<C:/Users/97292/.dsh/dsh-startup.json>)不是迁移后即可忽略的旧文件：[readSuiteConfig:57–63](<C:/Users/97292/.dsh/profiles/desktop/node_modules/dsh-boot-nexus/src/host/suite.js#L57-L63>)和[mergeSuiteConfig:197–203](<C:/Users/97292/.dsh/profiles/desktop/node_modules/dsh-boot-nexus/src/host/suite.js#L197-L203>)仍按legacy.suite → 原Suite JSON → extensions.suite合并。原Suite act2与Nexus legacy.suite.act2引用custom-mw4issgp；当前Nexus boot.suiteAct2另设whale-girl-scan-4k，故不把自定义模板称为当前必播模板，但必须保留。
- [自定义manifest:3,14,50](<C:/Users/97292/.dsh/startup-templates/custom-mw4issgp/template.json#L3-L50>)给出id、duration8064ms及layers[1].src=import-mw4issgp.mp4。完整目录包含manifest及assets子目录，不是只拷单个视频：


default-home/startup-templates的本轮完整OPS清单：

```text
startup-templates/
└── custom-mw4issgp/
    ├── template.json
    └── assets/
        └── import-mw4issgp.mp4
```

| 源 → 原baseline内副本 | bytes | 两端SHA256（PM已逐文件OPS stat核对） |
| --- | --- | --- |
| [原Suite配置](<C:/Users/97292/.dsh/dsh-startup.json>) → [Suite快照](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/dsh-startup.json>) | 1674 | 08566973ebe3fa5218180e1c72c9855b52ad1d47293af016610f427e443333ae |
| [自定义manifest](<C:/Users/97292/.dsh/startup-templates/custom-mw4issgp/template.json>) → [manifest快照](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/startup-templates/custom-mw4issgp/template.json>) | 1034 | f5581bf679acd930f04b8e07a2537e9686805c16cb594116846c5ac2d772a1e6 |
| [manifest引用视频](<C:/Users/97292/.dsh/startup-templates/custom-mw4issgp/assets/import-mw4issgp.mp4>) → [同结构视频快照](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/startup-templates/custom-mw4issgp/assets/import-mw4issgp.mp4>) | 8391471 | 970afeb9b8a981de88abc3997adba2d4aef7624d45b3deac9bab1033613ad937 |

父会话报告OPS batch j-5838b29f-85a8-4566-92a2-496fcb21765b为done2/failed0/unknown0、logical8394179 bytes；PM独立确认上述三个实体SHA。未读取/回显视频字节或照片/QR/音频DATA。模板根清单完整，2个目录项、2个文件项，无额外资源项；包内bundled模板仍由已封存082实体保留。

已安装入口列出的其他legacy候选中，默认home下chat-wallpaper.json、dsh-boot-animation.json、boot-animation.json及boot-nexus/legacy-animation.json均stat exists:false；settings/boot-animation.json查找为NOT_FOUND，保留该错误而非伪造读取成功。它们的未来外部覆盖、进程DSH_HOME和附加patch仍待加载态核对。C12可使用本地模板克隆作真实夹具，但升级/播放/回滚结果仍not-run。

## 9. Task0追加本地TGZ备份执行结果（2026-12-05，E0）

技能目录检索backup无匹配；采用已加载verification-before-completion与OPS copy/stat。既有baseline根已存在，本轮不新建目录，按父会话指定在根下使用deps-原filename作为13个目标，原有082包不覆盖。

| 检查对象 | 实际数量 | 实际bytes | 结果含义 |
| --- | --- | --- | --- |
| 正式profile引用的TGZ源 | 14/14 | 296209107 | 复制前后源SHA/bytes一致 |
| 本轮13次OPS copy成功 | 5/13 | 12614225 | source/backup逐对SHA/bytes一致 |
| 本轮13次OPS copy失败 | 8/13 | 13529621 | METADATA_UNSUPPORTED / os error1307，effectState:none、retry:never；目的仍absent |
| 保留的既有Nexus082副本 | 1/1 | 270065261 | 未重写，源/副本再次核对一致 |
| 原baseline内已验证TGZ合计 | 6/14 | 282679486 | 仅表示现有文件备份覆盖，非完整profile回滚通过 |

全部14对源→原baseline目的完整路径、每份bytes/SHA及成功/未落盘状态统一列于[回滚位置链第7.2节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md>)。5份新增为token-optimizer、convenient-window、email、hyperframes和remotion；其余8份未落盘。失败原文与字段亦在该节，不借其他通道重试，不改源TGZ/profile/产品源码、权限或owner。

本次只缩小TGZ副本缺口；两link安装入口PATH_RESTRICTED及完整目标快照仍open，不跟链遍历。真实browser前缀键、进程额外overlay/加载身份、传递依赖、全profile离线重放和双轨升级/回退仍待验。本轮未安装/启动隔离或正式profile，未运行产品构建、测试、提交或上传。

## 10. Q-AMBIENT-CROP-01兼容边界补录

统一自动化后续增量：父侧fresh `npm test`已回传exit0，433 tests＝432 pass、0 fail、1 skip；PM已核对[最终日志](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REGRESSION-0.9.0-rc.1.log:453>)的计数与SHA，完整身份及初次失败历史见[矩阵第8.4/8.5节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。这是自动化整合批次通过，不提升为正式GUI/native、三臂性能或双轨回滚验收；runtime软体积预算warning仍保留。

Q-AMBIENT-CROP-01为独立closure有限pass：[当前cover裁剪](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/39-ambient.js:236>)按媒体内在尺寸与视口计算居中source rect，再以9参数drawImage同步捕获；[捕获后立即wake](<F:/dsh插件工作区/_work/nexus-550c-20261203/src/runtime/50-boot.js:496>)保持capture在renderer仍attached时恰好一次，随后wake并dispose媒体。三原RED对应portrait video、ultrawide video、portrait image的source rect分别为[0,656.25,1080,607.5]、[640,0,1280,720]、[0,546.875,900,506.25]。父侧四文件定向回归59/59、exit0；原reviewer零编辑fixture独立复测23/23、exit0。该crop指屏保退出快照的cover构图，不是identity照片编辑器；裁定只到source/VM/Canvas API几何及资源释放，不涵盖GPU、真实像素、声卡、Desktop或整包。详见[矩阵第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)的命令、时长、范围与SHA。

本次不改照片/QR/曲库格式或原生存储，也不把屏保快照crop当作identity照片裁剪通过。preview诊断例外的限定结果见第5.2节；C20/C21仍需完整数据域和原生层验收。

