# Nexus 0.7.0 本地候选：安装、切换、卸载与回滚

本版本把 Animation 视频、Suite 与完整 550C/UEG 放入同一 Nexus 编排。DSH 主程序保持原版本；当前调查对象是 0.2.2-rc.1。候选的真实桌面视觉验收尚待完成，单元测试、真实服务组合测试与桌面验收分别记录。

## 构建与验证

在源码根目录执行：

~~~bash
npm run build
npm test
npm pack --pack-destination 'C:/Users/97292/dsh-plugins'
~~~

build 先恢复安装包中缺失的上游原件，再验证全部 86 份上游文件哈希，最后生成第三引擎与 Nexus inline runtime。npm 固定过滤的两个 .gitignore 以原始字节存于 assets/550c-source.json.gz；恢复前验证整个归档的提交、路径清单、字节数和 SHA-256，只创建缺失文件，已有损坏文件仍使构建失败。prepack 执行 build 并重建确定性源码归档。安装包携带 src、lib、assets、构建脚本、测试和本说明，运行时不依赖工作区。

## 安装与重启

先保存当前 profile 的 package.json、pnpm-lock.yaml、cordis 配置，以及 DSH_HOME 下的 dsh-boot-nexus.json、boot-nexus/media、dsh-startup.json 和 startup-templates。另留旧 0.6.2 tarball。安装前后的清单、SHA-256、执行结果与恢复入口见本次交付的安装记录；记录尚未写入的项目视为未执行。

~~~bash
dsh plugin --profile desktop add 'file:C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.7.0.tgz'
~~~

这条命令管理当前 profile 的插件依赖。宿主已在内存加载的模块需要完整退出并重开 DSH 才能可靠刷新；刷新网页并不等于已重载服务端插件。重启前保留续接记录及本次日志，不终止未保存的会话。

## 引擎与配置

在 Nexus 设置卡选择启动来源：clip 只播视频；suite 运行原版两幕；550c 运行原版 550C 或 UEG；random 保留原两种引擎各半；random-all 让三者各占 1/3。保存后使用预览检查。选中 550C 后，原设置中的 simple/full/off、UEG、配色、本地 BGM、身份卡、照片与二维码仍由原组件维护；原 localStorage 键保持兼容。

完整设置位于“设置 → 550C”。原页内的片头/UEG 预览经 Nexus 创建同一个受控实例。顶部 Nexus 开关与 schema 2 配置仍有效。更新检查保留真实上游信息；安装升级由 Nexus 包统一处理，避免在集成版中另装一份独立上游插件。

## 共存、禁用和卸载

旧 Animation、Suite、550C 插件可以保留安装；正式使用时让 Nexus 拥有启动渲染入口，独立旧入口保持禁用。Nexus 内部的三个引擎互斥。任意第三方旧插件并行启用的全部加载顺序尚待专门实测，不能据此宣称跨插件总是无竞争。其他主题、预设、素材不需要删除。

关闭 Nexus 启动功能可保存 enabled=false；宿主插件开关可撤销注册。禁用会释放 Nexus 拥有的 frame、消息监听、超时、标题栏样式与原设置注册，播放 iframe 销毁还会回收上游动画域内的计时器。已打开的旧客户端需刷新以反映服务端插件变动。

~~~bash
dsh plugin --profile desktop remove dsh-boot-nexus
~~~

卸载包保留个人配置和素材；localStorage 中的 550C 原键同样保留。卸载后重开 DSH，并核查旧客户端和路由退场。此处说明操作方式，实际是否执行以安装记录为准。

## 回滚

~~~bash
dsh plugin --profile desktop add 'file:C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.6.2.tgz'
~~~

完整退出并重开 DSH，确认版本 0.6.2。该旧包 SHA-256 为 576c439b6c3430cda3c538398342f1b509c912e1fb7900ddc3eb7e8d98ff9945。若已经保存仅新版识别的 choice=550c/random-all，回滚前恢复备份配置或显式选回 random/clip/suite；其他旧字段没有 schema 迁移。

若依赖命令失败，停止 DSH 后按备份清单恢复 manifest、锁文件与 cordis 配置，再按旧 tarball 重装。不要仅把旧 node_modules 目录覆盖到 pnpm 当前链接上。个人素材恢复采用备份清单逐项比较，不盲目清空现有目录。

## 实机验收清单

须分别记录：冷启动、服务端重启、550C simple/full 自然完成、UEG 自动/手动/Enter/Esc、照片及二维码、BGM 导入/试听/切换/淡出、原两个引擎与屏保、禁用/重启用、卸载/回滚、缩窗与标题栏。还需测量首帧闪烁、CPU/GPU/内存、启动耗时。测试夹具和模拟 DOM 的通过只覆盖相应分支，不替代这些项目。
