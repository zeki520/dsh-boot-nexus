# Nexus Studio 0.8.2基线与候选升级回滚runbook

更新：2026-12-06。状态：未来执行方案；本轮文档维护未执行安装、未启动/停止正式实例、未恢复用户文件。主会话回传RC2 fresh npm test exit 0（515 tests＝514 pass／0 fail／1 skip，36508.3541 ms）；engine 327059 B／13 parts／86 verifiedFiles；runtime 87401 B（软预算65536 B warning、硬预算98304 B内）。首个RC2 tarball为文档修改前的历史尝试：271696932 B，SHA-256 a959b994154a54989274b760f7f108ee792ec0f38704cf5b53a1712a1b24355c，npm shasum 3d36e606ca192325b028ed11be1121bbe5dabb87；package test 6/6、隔离CLI更新及verify:installed exit 0，均限synthetic Cordis context。文档修改后最终重打包与复验待做；RC2真实Loader/native/GUI、性能、完整profile与浏览器备份、实际双轨回滚仍open/not-run，不宣称一键回滚已验收。

## 1. 固定身份与备份现状

- 正式安装：C:/Users/97292/.dsh/profiles/desktop/node_modules/dsh-boot-nexus，manifest0.8.2。宿主E:/deepseekharness/resources/app/dsh，实际0.2.2-rc.1。
- 源码：[工作树](<F:/dsh插件工作区/_work/nexus-550c-20261203>)；原HEAD e14631ac400e6f91ba9cb3b79b2fd285bdc35a76不是082全态。独立Git快照13b1646472cba5cc448c20d5d2330bc91ff1b6b4，ref refs/nexus/baseline-082-20261205-2133，402条tracked与非ignored untracked；未移动分支/原index。
- 备份根：[本地备份](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133>)。详细来源见[基线审计](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/BASELINE_AUDIT.md#L5>)；该Git快照不包含ignored测试node_modules或全部用户数据，和文件/浏览器快照互补。

| 本地备份项 | 恢复语义 | 已知状态 |
| --- | --- | --- |
| [082实体目录](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/installed-082>) | 已解包真实Nexus包及其入口；校验实体与链接解析 | 279121064 bytes / 472 entries；目录revision2358545f6e1bdd8398979d3873c816a221bd396699543f691a42616ec4c14280，主会话记录 |
| [082 tarball](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/dsh-boot-nexus-0.8.2.tgz>) | 可重复安装源，270065261 bytes | PM本轮OPS stat：SHA256 998705f3b5625e1f87df72e40f213bfa4fc5b17caf7c9eee408dcb4b14df4723；实际使用前再复核 |
| [历史安装收据](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/INSTALLATION-082.json>) | 安装故障/恢复历史，不是本次回滚证明 | 旧回滚目标082前一版，不沿用其目标 |
| [profile manifest](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-package.json>)、[lock](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-pnpm-lock.yaml>) | 作为一致的profile依赖定义恢复 | 已复制；完整解析依赖快照仍需确认 |
| [Cordis层](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-cordis.yml>)、[Cordis覆盖](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-cordis.patch.yml>) | 同步恢复插件启停/组合与路径 | 已复制；含敏感配置时只本地处理 |
| [Nexus JSON](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/dsh-boot-nexus.json>) | 默认configFile原字节 | 已复制；真实覆盖路径清单仍open |
| [用户媒体](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/user-boot-nexus>) | 含隐藏.bundled-media.json的媒体与删除意图 | 媒体+music快照2/2，205996995 bytes，revision f11ee61736d613e3782be936080c5de32a045cb6eaa1ad4c0b706cbb2d1ecc49 |
| [音乐源目录](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/startup-music>) | 源文件/空目录；不是browser音频base64库 | 本轮为空目录 |
| browser前缀键/自定义模板/实际覆盖路径 | 同origin的dsh-550c-boot:*；原Suite JSON及custom完整目录 | Suite文件已新增快照并复核，详见第7节；browser/加载态覆盖仍open |

## 2. 操作前硬门禁

1. 备份manifest应记录每源/目的绝对路径、bytes、SHA、时间、有效DSH_HOME/profile/configFile/mediaDir、包/host/Node版本与链接解析；目录revision不能代替逐文件可追溯清单。
2. 补齐实际覆盖路径、自定义模板、浏览器原前缀键，以及其他插件当前实体/解析依赖快照。浏览器音频/身份/QR只留本地，认证token和无关storage不采集不回显。
3. 停止目标实例写者后做一致快照；恢复前核对目标profile/home及活动PID。正式desktop不作为隔离演练目标，所有OPS copy/move/remove先校验解析后的绝对路径。
4. 锁定文档冻结后新生成的RC2候选tarball并由包外receipt记录最终SHA；首次tarball仅是历史尝试（见[测试矩阵第11节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)）。当前0.9.0-rc.2仍是工程候选，不是稳定0.9.0；首次package/install验证限synthetic Cordis，不代表真实Loader，核心native/数据/回滚门禁未过，保持正式安装082。

## 3. 隔离profile准备与最小升级演练

由整合者创建独立home与profile。以下路径为计划中的新测试目录，使用前经OPS检查不存在/专用于本run，再经OPS创建和复制；本轮没有创建这些目录。

```text
ISOLATED_HOME = C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/rehearsal-home
ISOLATED_PROFILE = ISOLATED_HOME/profiles/nexus-090-rehearsal
ISOLATED_CONFIG = ISOLATED_HOME/dsh-boot-nexus.json
ISOLATED_MEDIA = ISOLATED_HOME/boot-nexus/media
CANDIDATE_TGZ = 文档冻结后重新打包的0.9.0-rc.2本地包（最终SHA记录于包外RC2 receipt）
```

通过OPS将profile-package→package.json、profile-lock→pnpm-lock.yaml、两Cordis层按原文件名复制到隔离profile；将082config/media/marker/music/templates复制到隔离home，并修正克隆配置中的真实路径。只连隔离数据，检查其他插件的绝对路径/副作用；需要完整Desktop shell来验native，服务组合脚本不替代。保留被测其他插件组合，禁用外部消息/自动任务等副作用时必须三臂一致并记录差异。

隔离重放前先检查[封存profile manifest](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-package.json#L49>)的file/link目标：49行link:../../plugins-local/dsh-our-free-model搬家后改变解析位置，68行绝对link:C:/Users/97292/eac-design-world-src仍指向外部原树，多条file:TGZ也在备份根外。须用OPS核对解析目标/字节SHA，复制所需对象并在隔离副本重连；禁止改原插件或原profile来补链。保持相对层级可维持锁语义；改变spec/lock时明确生成专用隔离锁并保留原快照，完成一致性审查后再执行frozen。共享pnpm store只作为只读内容来源，其可用性不能代替依赖备份。

本机2026-12-05 dsh --help、dsh plugin --help、dsh web --help均exit0，确认DSH_HOME/profiles选profile、plugin原样转交pnpm和web端口选项。包管理仍会处理profile整体依赖。只有上述file/link及锁一致性门禁通过后，才在隔离目录执行：

```bash
# 以下只在ISOLATED_HOME准备好且路径门禁通过后执行，绝不替换为正式desktop。
DSH_HOME="C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/rehearsal-home" dsh plugin --profile nexus-090-rehearsal install --offline --frozen-lockfile --ignore-scripts
DSH_HOME="C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/rehearsal-home" dsh plugin --profile nexus-090-rehearsal add "ABS_CANDIDATE_TGZ" --offline --ignore-scripts
```

先在082安装态记录依赖解析、入口、数据SHA与有效运行结果，再执行add候选。offline缺包就记录缺包/退出码，准备受控依赖快照后重跑；不修改正式profile来凑齐环境。frozen锁定仅用于还原经确认的隔离锁，候选add自然会变更隔离manifest/lock，这些变化必须审阅。回退还原的是演练起点的隔离082快照（含隔离重连的spec/lock），而非将正式profile原manifest盲覆到隔离home。

web最小加载可使用以下命令；它不证明nativeDesktop，也不用于绕过现有WCU拦截。完整native启动方式须按实际已安装桌面启动器/支持的profile参数观察确认，不虚构desktop flags：

```bash
DSH_HOME="C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/rehearsal-home" dsh --profile nexus-090-rehearsal --no-open --port 0
```

仅当隔离profile实际包含web入口并支持上述app flags才执行；输出的真实origin和PID写入run记录。新端口origin的storage不会自动继承原origin；通过已允许的正常界面导入本地合成键/备份夹具后再测试，不直接复制未验证的浏览器数据库，不拿改变origin规避页面限制。

## 4. 升级后检查与回退步骤

| 步 | 操作 | 完成标准 |
| --- | --- | --- |
| R01 | 082全新数据轨与082用户数据克隆轨分别留快照 | 两轨manifest、路径、SHA、browser origin清楚 |
| R02 | 隔离候选安装→完整重启 | 包/安装/实际加载身份一致；不是只看manifest |
| R03 | 执行兼容C01–C16及native核心用例 | 保存/重启/disable-enable/三引擎/身份音频素材都按对应层记录 |
| R04 | 候选中做受控配置/素材/曲库改动并记录delta | 明确哪些要回到082快照；不删用户原件 |
| R05 | 停止该隔离实例所有写入者并保留失败证据 | 没有活跃进程继续写旧目标；PID与绝对目标复核 |
| R06 | OPS按一致快照恢复manifest+lock+两Cordis层+082Nexus实体/链接及实际变化的依赖 | 不混合082包/候选lock/不同Cordis；其他插件变化清单逐项恢复 |
| R07 | OPS恢复JSON/media/marker/music/templates；正常允许的origin流程恢复本插件前缀键 | 只恢复本插件域，不清无关插件storage；文件/browser两域都有对照 |
| R08 | 需要依赖修复时在隔离home运行offline frozen install | exit0且解析树/实体SHA验证，不能仅凭命令成功签无连带变化 |
| R09 | 正常启动082，执行三引擎、数据、禁用/重启与其他插件检查 | 所有恢复不变量满足；实际加载082；无黑层/残留音频/数据丢失 |
| R10 | 独立复审run记录与工件 | 同一演练输入可复现；partial/not-run明确；确认后再批准正式runbook |

文件操作只走OPS。移除/移动候选残留前先备份并验证解析路径；不要执行git reset --hard到原HEAD，也不要只替换单tarball后假定lock/依赖/内存模块已回退。

## 5. 正式profile切换与故障触发

正式切换由主会话唯一执行，顺序为：隔离核心验收通过→真实用户browser/路径/依赖备份齐→独立复审P0/P1关闭→候选SHA锁定→正式安装→完整重启→核对实际加载与正式数据→收据。失败触发包括P0/P1、数据改变超出预期、加载身份不一致、其他插件连带变化、片头/屏保遮罩锁、不可恢复声音/配置故障。

触发后保存候选日志和快照delta、停止对应写者，按R05–R09对已确认的正式绝对目标恢复0.8.2全态。没有browser域备份时，文件回退不等于完整用户态回退，必须如实记录恢复覆盖缺口。不要以数据重置、移除无关插件或覆盖旧数据完成验收。

## 6. 当前结果

| 门禁 | 状态 |
| --- | --- |
| Git dirty快照、默认文件媒体与安装实体备份 | recorded，来源为主会话基线与本轮OPS路径检查 |
| Suite自定义目录/原配置、默认路径E0盘点 | 已补快照/3文件SHA一致；不是播放或加载态通过 |
| 实际启动覆盖、完整依赖快照/映射、真实browser私有键 | open；14TGZ与2link明细见第7节 |
| 全新隔离profile082→candidate→082 | not-run |
| 用户数据克隆profile082→candidate→082 | not-run |
| 完整nativeDesktop和三臂性能 | not-run |
| 正式候选安装/切换/回退 | not-run；核心门禁前保持082 |

跨文档入口：[兼容清单](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)、[真实环境验收](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/REAL_ENV_ACCEPTANCE.md>)、[三臂性能](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/PERFORMANCE_BENCHMARK.md>)、[REQ矩阵](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/TEST_MATRIX.md>)。

## 7. Phase0续查：原baseline位置链与待补依赖（E0）

### 7.1 原baseline只追加、不替换

原根固定为[baseline-082-20261205-2133](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133>)。已存在子目录为[installed-082](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/installed-082>)、[user-boot-nexus](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/user-boot-nexus>)、[startup-music](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/startup-music>)、[startup-templates](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/startup-templates>)与[browser](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/browser>)；browser现有自动化工件不是用户私有键导出。新增Suite配置与custom完整目录的源→目的、manifest资源引用和三个SHA见[兼容续查第8节](<F:/dsh插件工作区/_work/nexus-550c-20261203/docs/CONFIG_COMPATIBILITY.md>)。父OPS batch补快照done2/failed0/unknown0、logical8394179 bytes，PM已核对三文件SHA相同。

[live package](<C:/Users/97292/.dsh/profiles/desktop/package.json>)与[封存package](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-package.json>)同SHA75361ee6af4a6a3d589e620046709bed377875d74f863f67d04a59c47fbda6ff；[live lock](<C:/Users/97292/.dsh/profiles/desktop/pnpm-lock.yaml>)与[封存lock](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-pnpm-lock.yaml>)同SHA66e1f9b17bc0a77dc02cbbb200f14a44db95b513bb061367a563eacc69743769；[live Nexus JSON](<C:/Users/97292/.dsh/dsh-boot-nexus.json>)与[封存JSON](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/dsh-boot-nexus.json>)同SHAab361cdc2510eb870d8b42dc5701ea58aafa9d1bffa4e82a6803385e85515542。

[live Cordis覆盖](<C:/Users/97292/.dsh/profiles/desktop/cordis.patch.yml>)为89699 bytes/SHA6529d183194f156394c031554c20ff4282ba7cc6b5d7d501b7c945c751dfa534；[原封存覆盖](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/profile-cordis.patch.yml>)为89696 bytes/SHAad7856cba7ea92b9ccade0da8adc8afeb455f9f47fde11b80385770dd1cd3a65。两者544–545行boot-nexus disabled:false相同；未把整文件差异归因为Nexus，也不覆盖原baseline。真正正式切换前另存带新时间的pre-cutover快照，恢复时依据本次实际变更集，防止回退其他插件同期设置。

### 7.2 14个file输入：声明 → 原实体 → 原baseline

全部14个直接file: TGZ源实体均已stat/hash，总296209107 bytes。2026-12-05本轮PM按父会话追加Task0，仅用OPS对缺失13份各copy一次：5份成功并逐对stat验证，共12614225 bytes；8份返回元数据错误且目的仍absent，共13529621 bytes。已有Nexus082不覆盖、再次核对SHA/bytes一致。原baseline内实际验证6/14份，共282679486 bytes；全部14源的字节/SHA未变化。本表同时给出成功与未落盘目标，不把计划目的当存在工件。

| 依赖 / 声明行 | TGZ源实体 | 原baseline内目的完整路径 | bytes | 源/成功副本SHA256 | 本轮实际结果 |
| --- | --- | --- | --- | --- | --- |
| @local/dsh-blackbird / [manifest:13](<C:/Users/97292/.dsh/profiles/desktop/package.json#L13>) | [local-dsh-blackbird-0.3.1.tgz](<C:/Users/97292/dsh-plugins/local-dsh-blackbird-0.3.1.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-local-dsh-blackbird-0.3.1.tgz` | 27673 | eb3bd78ccaedbf4af2b5b06807361c9a8d83d14350bc614ac607b7f4f0bfcd39 | METADATA_UNSUPPORTED；目的absent |
| @local/dsh-flclash-vpn / [manifest:14](<C:/Users/97292/.dsh/profiles/desktop/package.json#L14>) | [local-dsh-flclash-vpn-0.5.7.tgz](<C:/Users/97292/dsh-plugins/local-dsh-flclash-vpn-0.5.7.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-local-dsh-flclash-vpn-0.5.7.tgz` | 96324 | eccb6b3afc4033b62d9870fe1a3975a0132abd7b2ae59be6a24a62611e56cc51 | METADATA_UNSUPPORTED；目的absent |
| @local/dsh-mathmodeling-workflow / [manifest:15](<C:/Users/97292/.dsh/profiles/desktop/package.json#L15>) | [local-dsh-mathmodeling-workflow-0.5.1.tgz](<C:/Users/97292/dsh-plugins/local-dsh-mathmodeling-workflow-0.5.1.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-local-dsh-mathmodeling-workflow-0.5.1.tgz` | 4119641 | 5c02a4ba103295e12932299316e7790d8280e860d7d68433c41f59b7eb1b954e | METADATA_UNSUPPORTED；目的absent |
| @zoria-lind/dsh-token-optimizer / [manifest:22](<C:/Users/97292/.dsh/profiles/desktop/package.json#L22>) | [zoria-lind-dsh-token-optimizer-3.0.1-audit.7.tgz](<F:/dsh插件工作区/audit/dist/zoria-lind-dsh-token-optimizer-3.0.1-audit.7.tgz>) | [deps-zoria-lind-dsh-token-optimizer-3.0.1-audit.7.tgz](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-zoria-lind-dsh-token-optimizer-3.0.1-audit.7.tgz>) | 64449 | c01097327dc3ccc12e7d353466a48de76a34fa86128d8dd28e219b37ef9c30c2 | 本轮created-verified；SHA/bytes一致 |
| agent-useful-skills / [manifest:23](<C:/Users/97292/.dsh/profiles/desktop/package.json#L23>) | [agent-useful-skills-1.5.3-local.1.tgz](<F:/dsh插件工作区/agent-useful-skills-repair-20261128/agent-useful-skills-1.5.3-local.1.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-agent-useful-skills-1.5.3-local.1.tgz` | 891397 | 5c0a57a716a65ae2df93ceb59a038f1d743ca8a16040215d22f56b1fe6e52219 | METADATA_UNSUPPORTED；目的absent |
| dsh-boot-nexus / [manifest:31](<C:/Users/97292/.dsh/profiles/desktop/package.json#L31>) | [dsh-boot-nexus-0.8.2.tgz](<C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.8.2.tgz>) | [dsh-boot-nexus-0.8.2.tgz](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/dsh-boot-nexus-0.8.2.tgz>) | 270065261 | 998705f3b5625e1f87df72e40f213bfa4fc5b17caf7c9eee408dcb4b14df4723 | 既有保留；SHA/bytes一致 |
| dsh-convenient-window / [manifest:38](<C:/Users/97292/.dsh/profiles/desktop/package.json#L38>) | [dsh-convenient-window-0.2.1-adapt.1.tgz](<C:/Users/97292/dsh-plugins/dsh-convenient-window-0.2.1-adapt.1.tgz>) | [deps-dsh-convenient-window-0.2.1-adapt.1.tgz](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-convenient-window-0.2.1-adapt.1.tgz>) | 6369221 | ffd15819a9aa06bf02541fba3fc70c493d6693544774ac48c2597b7db3c9d5ba | 本轮created-verified；SHA/bytes一致 |
| dsh-download-nexus / [manifest:39](<C:/Users/97292/.dsh/profiles/desktop/package.json#L39>) | [dsh-download-nexus-0.6.12.tgz](<C:/Users/97292/dsh-plugins/dsh-download-nexus-0.6.12.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-download-nexus-0.6.12.tgz` | 149412 | ad94b7f9d90d2da790bfc414960fda7e59a19a5f72a17eff33bd468b4e1e079f | METADATA_UNSUPPORTED；目的absent |
| dsh-email / [manifest:40](<C:/Users/97292/.dsh/profiles/desktop/package.json#L40>) | [dsh-email-1.1.0.tgz](<F:/dsh插件工作区/_work/final-audit-delivery/dsh-email-1.1.0.tgz>) | [deps-dsh-email-1.1.0.tgz](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-email-1.1.0.tgz>) | 2839498 | ef2f123f70a6e2b140fbea1d5a3a7bcd5155f443e42248b85a5ceeea249007c6 | 本轮created-verified；SHA/bytes一致 |
| dsh-hyperframes / [manifest:42](<C:/Users/97292/.dsh/profiles/desktop/package.json#L42>) | [dsh-hyperframes-0.14.9-rc1.2.tgz](<F:/dsh插件工作区/dsh-hyperframes-audit-20261205/dist/dsh-hyperframes-0.14.9-rc1.2.tgz>) | [deps-dsh-hyperframes-0.14.9-rc1.2.tgz](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-hyperframes-0.14.9-rc1.2.tgz>) | 2933668 | 3aa493dfc74cba0f49568638b00bf6ae5bcd8ca06b514089fdcbf13ffb15b7e0 | 本轮created-verified；SHA/bytes一致 |
| dsh-lazy-mcp / [manifest:43](<C:/Users/97292/.dsh/profiles/desktop/package.json#L43>) | [dsh-lazy-mcp-0.4.1.tgz](<C:/Users/97292/dsh-plugins/dsh-lazy-mcp-0.4.1.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-lazy-mcp-0.4.1.tgz` | 128175 | 26f40a3ad8e394c0d17ed8e68d9fc9b9b814bd39fc6f43cc5e8583c9707c3615 | METADATA_UNSUPPORTED；目的absent |
| dsh-purge-community / [manifest:56](<C:/Users/97292/.dsh/profiles/desktop/package.json#L56>) | [dsh-purge-community-1.7.24.tgz](<C:/Users/97292/dsh-plugins/dsh-purge-community-1.7.24.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-purge-community-1.7.24.tgz` | 2065802 | dbe8576fbfa46ee2092368f9d5a3b6d17e7251863238bd8b7f8c14cedc5ff06d | METADATA_UNSUPPORTED；目的absent |
| dsh-remotion / [manifest:57](<C:/Users/97292/.dsh/profiles/desktop/package.json#L57>) | [dsh-remotion-0.13.7-compat.rc1.1.tgz](<F:/dsh插件工作区/dsh-remotion-audit-20261202/repo/dist/dsh-remotion-0.13.7-compat.rc1.1.tgz>) | [deps-dsh-remotion-0.13.7-compat.rc1.1.tgz](<C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-remotion-0.13.7-compat.rc1.1.tgz>) | 407389 | 7514ebef8d9ce3ec708d0b985f29b89a0fb02b4a2ea779aa50b360615a433375 | 本轮created-verified；SHA/bytes一致 |
| dsh-vibe-math / [manifest:64](<C:/Users/97292/.dsh/profiles/desktop/package.json#L64>) | [dsh-vibe-math-2.8.6-local.2.tgz](<C:/Users/97292/dsh-plugins/dsh-vibe-math-2.8.6-local.2.tgz>) | `C:/Users/97292/dsh-plugins/nexus-090-baseline-20261205-2133/deps-dsh-vibe-math-2.8.6-local.2.tgz` | 6051197 | 710dde337ed57bb3d6df550860940d0ecc48f79bf8c6abd9231726297cfb2b27 | METADATA_UNSUPPORTED；目的absent |

位置链规则：保留原根与既有082包；其余13个目标按父会话许可直接置于原根，名称为deps-原filename。没有新建dependencies/local-tarballs子目录，也没有改原manifest/lock或profile重连。5个成功目标为普通文件；8个失败目标在复制后stat仍exists:false。所有源/目的均已逐对stat，既有082与5新副本SHA和bytes相同。

8次失败均为OPS返回：

```text
code: METADATA_UNSUPPORTED
message: copy: 这个安全 ID 不能分配为此对象的所有者。 (os error 1307)
effectState: none
retry: never
```

这是保留Windows元数据时的工具错误；未推断具体SID归属，未修改源权限/owner，未重试失败操作，未改用shell、Node文件API或其他通道。8份缺口保留open，副本之外的两link/浏览器域/传递依赖与全profile离线重放也不由此次复制签署通过。

[lock:39–46](<C:/Users/97292/.dsh/profiles/desktop/pnpm-lock.yaml#L39-L46>)等同盘file版本被归一为相对../../../dsh-plugins，跨盘F:版本保持绝对路径；[Nexus锁项:92–94](<C:/Users/97292/.dsh/profiles/desktop/pnpm-lock.yaml#L92-L94>)也如此。搬home/profile后仅保留manifest绝对specifier不代表lock相对定位仍成立；隔离副本须维持拓扑或成对重连manifest/lock，先核对再offline frozen。基线锁保持原字节，隔离专用锁单独保存，不把frozen当自动修复手段。

### 7.3 两个link与安装映射：保留真实缺口

| 声明 → 按正式profile基准解析的目标 | 已检查内容 | 隔离/回滚仍需 |
| --- | --- | --- |
| [manifest:49](<C:/Users/97292/.dsh/profiles/desktop/package.json#L49>) link:../../plugins-local/dsh-our-free-model → C:/Users/97292/.dsh/plugins-local/dsh-our-free-model | [目标manifest](<C:/Users/97292/.dsh/plugins-local/dsh-our-free-model/package.json>)，v2.9.3，6032 bytes/SHA1c57ca5735726754701f1052f93f234a6d77413e3aef1bd2770b2e630569ce0b；dependencies/dev/optional/peer无file/link/workspace声明 | 完整目标目录快照、文件清单与派生隔离重连；计划放原baseline的dependencies/link-targets/dsh-our-free-model |
| [manifest:68](<C:/Users/97292/.dsh/profiles/desktop/package.json#L68>) link:C:/Users/97292/eac-design-world-src → C:/Users/97292/eac-design-world-src | [目标manifest](<C:/Users/97292/eac-design-world-src/package.json>)，v0.6.1，2824 bytes/SHA2bcf314257a9501d7efec4714d5e392cc56d41652d3e5c8e7a2128fe7504f327；同样无本地依赖声明 | 完整目标目录快照、文件清单与派生隔离重连；计划放原baseline的dependencies/link-targets/eac-design-world |

[lock:147–148](<C:/Users/97292/.dsh/profiles/desktop/pnpm-lock.yaml#L147-L148>)保持第一个相对link；[lock:204–205](<C:/Users/97292/.dsh/profiles/desktop/pnpm-lock.yaml#L204-L205>)把第二个version归一为link:../../../eac-design-world-src。OPS stat安装node_modules入口时两项均返回PATH_RESTRICTED：stat: Links, reparse points and special objects are not traversed; inspect the target path for the offending entry。以上目标是声明/lock解析及目标manifest存在证据，不是readlink证明；实际安装映射仍open。不绕过No-follow、不用shell读文件或跟随链接补证。

[安装映射文件](<C:/Users/97292/.dsh/profiles/desktop/node_modules/.modules.yaml>)为48802 bytes/SHA467524104b153a4d3409a0d6f52bbf2cd63e71eb0923637f69e658eb34cc0a52；[1696–1716行](<C:/Users/97292/.dsh/profiles/desktop/node_modules/.modules.yaml#L1696-L1716>)记录nodeLinker=hoisted、packageManager=pnpm@11.28.5、storeDir=C:/Users/97292/AppData/Local/pnpm/store/v11、virtualStoreDir=C:/Users/97292/.dsh/profiles/desktop/node_modules/.pnpm。仅记录元数据，未扫描store。待补该映射文件的原快照、其他插件完整实体/解析图及可离线重放输入；目标manifest存在不代表目标目录或传递依赖已封存。隔离install与store/virtualStore必须指向隔离受控位置，未核实可读共享store等于可读不写的证据时不宣称零全局副作用。

当前收口：Suite源配置与自定义完整目录备份已验证；默认config/media路径已有磁盘和持久日志证据。14TGZ源已核对，baseline中6份已验证（既有082+本轮新增5），另8份因METADATA_UNSUPPORTED保持open。真实browser前缀键、额外启动overlay/加载身份、两link完整快照/安装映射及全profile离线重放仍open。所有R01–R10、native与性能保持not-run。

