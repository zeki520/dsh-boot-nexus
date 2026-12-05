# Nexus 0.7.0：三引擎本地集成计划

目标：在不改变 DSH 主程序的前提下，把 dsh-550c-boot 完整视觉、音频、UEG 三幕和设置接入 Nexus。工作区隔离于 feat/550c-integration-20261203；不提交或推送。

## 已确认基线

- Nexus e14631ac400e6f91ba9cb3b79b2fd285bdc35a76，现有 76/76 单测通过；inline runtime 58,726 字节，软预算 65,536。
- 550C upstream 0.5.2，完整历史克隆保留在外部参考目录；内置副本保留原始源码、资源、许可证、署名和 SHA-256 清单。
- 当前 GUI 浏览器 lane 返回 WCU_POLICY_DENIED；真实视觉、冷启动和 GPU 指标保持未执行状态，不用 Mock 结果替代。

## 设计决定

1. boot.choice 扩展为 random / clip / suite / 550c；现有默认随机仍只覆盖原两引擎，新增显式随机三引擎选项以免静默改变用户启动体验。
2. 第三引擎按需加载完整独立资源包，运行于同源 iframe。Nexus 继续拥有唯一首帧遮罩、状态机、屏保和退出控制；不增加第二个自动启动 hook。
3. 原始 13 段客户端源码由可重放、逐项断言的构建变换产生 factory。UI 模式传入宿主实际 React；播放模式不依赖 React，也不伪造 require、slots、ctx 或宿主 API。
4. 播放 frame 使用真实父窗口 localStorage 对象读取现有浏览器偏好，兼容桌面存储代理。所有原视觉、BGM CRUD、二维码编码/识别、照片和三幕资源保留；原 storage key 不迁移或清空。
5. 设置直接组合原始行组件；预览交给 Nexus 的统一播放接口。原更新检查保留，只读检查上游；升级以 Nexus 统一包为单位，禁止内嵌 standalone 安装器改变 profile。
6. frame 协议绑定 contentWindow、origin、版本和随机 nonce；加载失败、超时、运行异常应触发 failed 并退出到主 UI，禁止串入另一媒体池。销毁 frame 清理所有页面计时器、监听器、音频、shadow 和嵌套 UEG frame。
7. 紧贴原始 adaptCaption 行为向父页透明标题栏及 fullscreen 元数据搭桥；返回 disposer 恢复全部父页变更。
8. 与独立旧插件共存以实际 sentinel/DOM 和生命周期证据为准；保留安装和配置。未验证的外部插件抢占行为在冲突报告中列出，不宣称覆盖。

## 实施与验收

- 源码审计：版本、资源、依赖、远程加载、更新器、权限、消息来源和销毁路径；区分可证实问题与待验项。
- RED：新增选择/规划、资源路由边界、factory 零自动挂载、播放完成/skip/error/timeout、nonce/source、重复预览及销毁测试，先确认测试暴露缺失实现。
- GREEN：构建变换、资源服务、第三 renderer、设置与统一预览、版本一致性；保留前两引擎修复。
- 构建和包：0.7.0 本地候选 tgz、SHA-256、完整上游清单、变换补丁、source diff、测试与兼容矩阵。
- 真实宿主：用可用官方工具与独立 profile 做实际 HTTP/安装/启用/禁用/卸载/回滚；安装当前 profile 前备份配置、包清单、lock 与旧包，先保存续作入口。需要重启当前会话时先持久化进度。
- 报告：逐项列明 PASS / FAIL / NOT-RUN、证据层级、性能量测范围、未验的浏览器/桌面门禁，不以静态或模拟结果宣称视觉通过。
