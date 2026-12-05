# Nexus Studio 同机三臂性能验收

更新：2026-12-06。状态：可执行采样方法，尚无同机三臂真实性能结果。工程已执行构建和隔离自动化，均不作为正式桌面性能采样。0.8.2 npm test耗时35407.3299ms是测试套件时间，不是首帧、冷启、CPU或GPU数据。

## 1. 三臂与环境控制

关联REQ-PERF-01、REQ-OWNER-01、REQ-ASSET-02、REQ-UI-06。需求来源为主会话checkpoint User full upgrade contract意图转述及[实施计划](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/NEXUS_STUDIO_PLAN.md#L83>)。原计划仅写082/new，已回报补齐disabled。

| 臂 | 含义 | 必须固定/记录 |
| --- | --- | --- |
| D disabled | 完整同一Host profile中插件不加载的主对照 | 从实际Cordis组合确认插件未apply/未注入；不是仅设Nexus enabled=false |
| B 0.8.2 | 封存的082实体包与082数据克隆 | [封存实体](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/installed-082>)；同media SHA/配置/其他插件/本机资源 |
| C candidate | 同一候选tarball SHA与相同数据夹具 | 候选manifest/runtime/meta/已加载入口，候选期改动无测量漂移 |

enabled=false但插件已加载另作功能子场景，不与D混淆。D没有引擎首帧，记N/A；不把零值塞进引擎平均。B/C各引擎保持相同固定素材/模板/模式与音频设置；random先固定种子和实际选择结果再比较。

记录OS build、CPU/GPU/驱动、逻辑核数、RAM、电源模式、屏幕/Windows缩放、host0.2.2-rc.1、Node24.22.1、浏览器/WebView版本、其他插件组合、网络、媒体/配置SHA、profile/home/origin、同后台负载。禁止上传私有媒体。使用合成/已同意的本地夹具，profile之间不共享写目录。

## 2. 预登记的有限采样次序

1. 先完成权限/采集能力检查、候选可用与身份锁定。完整native权限缺失则Native CPU/GPU/RAM/听感/冷启各字段not-run；可单独采fixture，仅签对应层。
2. 每臂1次warm-up不入统计；公共启动场景每臂5次process-cold、10次warm。process-cold=目标完整进程树结束后正常重启，保留同等磁盘缓存条件；不清系统缓存，不声称OS cold。
3. 使用交错区组D/B/C、B/C/D、C/D/B循环并记录次序，避免一臂总处于冷缓存/热机。首次启动/一次性播种开销独立，不混进稳态。
4. B/C每引擎先3次同素材warm采样，覆盖自然结束、skip与error，主比较均用相同场景。噪声或回归疑点再将相应单场景扩到至少30次，新增样本单列，避免无界扩大。
5. 每臂静置60秒窗口；B/C连续预览20轮（正常完成与显式取消各10轮）、结束后等待同样的稳定窗口，再采idle与资源计数。背景插件副作用保持相同且受控。
6. 保存原始样本、失败/丢失覆盖原因；按run/arm/scenario分组报告中位数、min/max和成对差值。小样本不把p95当稳定估计；达到30+时才给p95并声明样本量，CI仍按数据性质与量级选择。

## 3. 指标、时间锚点与判定

| 指标 | 精确定义/方法 | 输出与限制 |
| --- | --- | --- |
| Host可交互 | 目标进程启动→真实主界面响应固定输入 | 独立于演出自然完成时间；D/B/C对照 |
| first-frame/setup | 请求/准备t0→首个实际呈现帧t1；资源load/decode与呈现分开 | video优先requestVideoFrameCallback；普通loadeddata只证明就绪；Suite/550C用实际首可见帧或同层trace |
| designed duration | 原演出预定播放时长、实际natural end | 与setup/cleanup开销拆开，不能删幕/换短片来优化 |
| settings/library | 点击入口/导航→可操作控件与首屏可见项 | 同库大小/同排序/同探测缓存；记录已probe数量和最大并发 |
| CPU | 同采样窗口目标进程树累计CPU秒差/实际wall秒 | core-equivalent%=100*cpuSec/wallSec；system-normalized再除逻辑核数；两者列名明确 |
| RAM | 目标树各进程PrivateBytes和WorkingSet逐样本求和 | 多进程WorkingSet含共享页，不能称真实独占物理占用；加总PrivateBytes是提交量 |
| GPU | 实际目标进程PID的GPU Engine计数或系统trace | 声明适配器/engine/采样源，多引擎不盲加成单一利用率；工具/计数器缺失not-run |
| dispose | stop/skip/abort→最后媒体/根/锁/listener/timer/iframe释放 | 可观测计数归零是硬不变量；记录完成时延与主界面可交互 |
| 增长/泄漏 | 第1/5/10/20轮稳定后资源及内存趋势 | 缓存warm-up与持续增长分开；没有同层资源计数不因一张RAM图认定泄漏 |

优先使用同一单调时钟；跨进程事件采用明确时钟对齐与误差界。浏览器事件/trace不得注入到已被拒绝的Host页面；新增测试观测钩子应在隔离候选中显式启用，记录其开销，三臂可比。

现有runtime软预算65536字节、硬预算98304字节，当前082为64778字节，见[构建预算](<F:/dsh插件工作区/_work/nexus-550c-20261203/scripts/build-runtime.mjs#L37>)。这是包预算，不是性能结果，也不是config请求64KiB。

数值性能SLO尚无用户指定绝对阈值。执行者必须在看候选结果前登记允许回归量/噪声处理并由整合者冻结；阈值未冻结时结论为measured-awaiting-threshold，不事后选阈值签pass。零残留owner/锁/音频、有限probe队列、库不全量预解码等结构要求不依赖数值SLO。

## 4. Windows CPU/RAM只读采样器

未来执行者先通过OPS在隔离artifacts目录创建以下PowerShell脚本，再用进程工具运行。脚本只向stdout输出NDJSON，不直接读写用户文件。TargetProcessIds必须来自已识别的同一DSH/Electron/WebView进程树，包含renderer/GPU进程；进程重启或新子进程出现时本段覆盖失效，重新捕获树并记为新run，不混用PID。

```powershell
param([Parameter(Mandatory=$true)][string]$ProcessIdsCsv, [int]$Samples = 60, [int]$IntervalMs = 1000)
$TargetProcessIds = @($ProcessIdsCsv.Split(',') | ForEach-Object { [int]$_.Trim() })
if (!$TargetProcessIds.Count -or $Samples -lt 2 -or $IntervalMs -lt 100 -or ($TargetProcessIds | Where-Object { $_ -le 0 })) { throw 'Invalid sample arguments' }
$logicalCores = [Environment]::ProcessorCount
$clock = [Diagnostics.Stopwatch]::StartNew()
$previous = @{}
for ($sampleNo = 0; $sampleNo -lt $Samples; $sampleNo++) {
    $observed = @()
    foreach ($targetId in $TargetProcessIds) {
        $proc = Get-Process -Id $targetId -ErrorAction SilentlyContinue
        if (!$proc) { throw "Target process exited: $targetId; start a new run" }
        if ($null -eq $proc.CPU) { throw "CPU counter unavailable: $targetId" }
        $identity = $proc.Id.ToString() + ':' + $proc.StartTime.ToUniversalTime().Ticks
        $observed += [pscustomobject]@{ identity=$identity; id=$proc.Id; cpu=[double]$proc.CPU; private=[long]$proc.PrivateMemorySize64; working=[long]$proc.WorkingSet64 }
    }
    $wall = $clock.Elapsed.TotalSeconds
    $delta = 0.0
    foreach ($row in $observed) {
        if ($previous.ContainsKey($row.identity)) { $delta += $row.cpu - $previous[$row.identity] }
        elseif ($sampleNo -gt 0) { throw 'Process identity changed; start a new run' }
        $previous[$row.identity] = $row.cpu
    }
    $elapsed = if ($sampleNo -gt 0) { $wall - $lastWall } else { 0 }
    $corePercent = if ($elapsed -gt 0) { 100.0 * $delta / $elapsed } else { $null }
    [pscustomobject]@{ sample=$sampleNo; wallSeconds=$wall; processIds=$TargetProcessIds; cpuCorePercent=$corePercent; cpuSystemPercent=if($null -eq $corePercent){$null}else{$corePercent/$logicalCores}; privateBytes=($observed | Measure-Object private -Sum).Sum; workingSetBytes=($observed | Measure-Object working -Sum).Sum } | ConvertTo-Json -Compress
    $lastWall = $wall
    if ($sampleNo + 1 -lt $Samples) { Start-Sleep -Milliseconds $IntervalMs }
}
```

执行参数示例：powershell -NoProfile -NonInteractive -File ABS_SAMPLER.ps1 -ProcessIdsCsv "111,222" -Samples 60 -IntervalMs 1000。PID是示例，执行前替换为实际已识别目标；CSV字符串避免原生进程参数数组解析歧义。PM仅用Get-Process读取了本次诊断PowerShell自身字段，确认CPU/PrivateMemorySize64/WorkingSet64可读（Windows PowerShell5.1.26100.8875）；该能力探测不是DSH性能样本。用host job工具追踪长采样、采集stdout后通过OPS保存，保持可中断，不尾随后台符号。

GPU先核实系统是否存在目标GPU计数器/trace能力及读取权限，再按PID收集；不存在就记not-run。Get-Process CPU/WorkingSet/PrivateBytes不含GPU利用率。任何缺失指标保留空值+coverage reason，不用估算补表。

## 5. 待填结果表与准入

| Arm / 场景 | n / cold-warm | first-frame/setup | Host/settings/library | CPU / RAM / GPU | dispose / 20轮增长 | 原始工件 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D disabled | 0 / not-run | 引擎N/A | not-run | not-run | not-run | 无 | not-run |
| B 082 / Animation | 0 / not-run | not-run | not-run | not-run | not-run | 无 | not-run |
| B 082 / Suite | 0 / not-run | not-run | not-run | not-run | not-run | 无 | not-run |
| B 082 / 550C | 0 / not-run | not-run | not-run | not-run | not-run | 无 | not-run |
| C candidate / 三引擎各行 | 0 / not-run | not-run | not-run | not-run | not-run | 无 | not-run |

通过条件：同候选身份与同机三臂原始证据齐、预登记预算达标、结构不变量通过、无未解释持续增长；浏览器fixture与native结果分表，权限缺失不得签native pass。真实系统范围与执行顺序见[真机验收](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REAL_ENV_ACCEPTANCE.md>)。

## 6. Phase0续查后的夹具一致性门禁

三臂应一并克隆原Suite JSON、完整custom-mw4issgp目录及manifest所引assets视频；新补快照3文件SHA已与源一致，详细bytes/SHA/目录结构见[配置第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)。manifest duration8064ms是设计参数，不是本机实测播放时长、首帧或开销，未解码也不声明codec/分辨率支持。

14个file TGZ源存在/hash已确认，只代表E0输入；已验证6/14份副本、282679486 bytes；另8份因METADATA_UNSUPPORTED未落盘，2个link完整快照与安装映射、全profile离线重放尚open，详见[回滚第7节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/ROLLBACK.md>)。三臂使用同一经过重连核对的隔离依赖组合并固定配置/模板SHA；PATH_RESTRICTED/no-follow不经旁路解决。宿主进程只读枚举不是CPU/GPU/RAM采样，本轮三臂结果n仍为0。

## 7. 冻结候选构建体积（非性能采样）

最终 fresh `npm test` exit 0，454＝453 pass／0 fail／1 skip，34690.669 ms；[最终日志](<REGRESSION-0.9.0-rc.1-final.log>) SHA-256 `802a514a6b20695f73bb3f826b13813822ac1cb5ed9f0268240a72f44fcd4aca`。本次 runtime 87401 B（SHA-256 `d16185c888a43c020d2d63e79343798bd839d578f2170963f084152c9f0102a5`），超过软预算 65536 B、低于硬预算 98304 B，明确保留 WARN。相较 0.8.2 历史 64778 B 是体积增长；未提高预算，也不称 CPU／GPU／RAM 已改善。派生 550C engine 为 307966 B／13 parts／86 verifiedFiles。三臂实测样本仍 n=0；运行设计时长与系统额外开销仍待分离采集。
