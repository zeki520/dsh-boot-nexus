# 来源与署名

Nexus 集成编排由 zeki520 维护。原引擎作者、资源与许可证分别保留；适配并不改变原作者归属。

- Animation: [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation)，沿用 Nexus 0.6.2 已验证的活跃 Turn 屏保保护。
- Suite: [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite)，沿用 0.6.2 已回移的 v2.16.17 确认键与黑幕命中补丁，引擎与资源位于 assets/suite；此目录保留 Nexus 分叉与回移，非上游完整原样快照。MIT 原文随包保留于 [assets/suite/LICENSE](assets/suite/LICENSE)，Copyright (c) 2026 沈宏宏；对照 v2.16.11 提交 `baec191c80fa057cab690997e269392dc9ca841e` 与 v2.16.17 提交 `ca350b08758ed54d46db60bdb17c515f7d8b42b9` 的 [LICENSE](https://github.com/LeeRolling/dsh-boot-suite/blob/baec191c80fa057cab690997e269392dc9ca841e/LICENSE)，两者 Git blob 均为 `6b48462f7a94c3d6e299b82041d2cfe03ffaee9e`，原文字节一致。各媒体的 NOTICE 另行保留，不将引擎 MIT 声明扩展为全部媒体授权。
- Suite 鲸鱼娘素材来源许可证：[NativeDog1/dsh-boot-animation 的固定 LICENSE](https://github.com/NativeDog1/dsh-boot-animation/blob/24c711296cb4af2618fef4f65e81346a660fc67b/LICENSE)，完整逐字保留于 [UPSTREAM-LICENSE.NativeDog1.txt](assets/suite/templates/whale-girl-scan/UPSTREAM-LICENSE.NativeDog1.txt)。上游 BSD-3-Clause 原文明确包括 `lib/clips.data.js` 片段及其 `media/*.mp4` 输入；当前 Suite 2K 片与上游输入的精确变换链、原始动画权属仍待核验。
- 550C: [yannicksong0106/dsh-550c-boot](https://github.com/yannicksong0106/dsh-550c-boot)，版本 0.5.2，提交 df7d202f62088897f476961ef87f408fb525b1ac。MIT License，Copyright (c) 2026 Ziyang Song。工作区中的 86 份上游跟踪文件完整保存在 assets/550c-upstream，逐文件 SHA-256、字节数与来源见 nexus-provenance.json；原 LICENSE、CREDITS、README、CHANGELOG 与文档均保留。安装包另带全部 86 份原始字节的确定性 assets/550c-source.json.gz，供 build 恢复 npm 固定过滤的两个 .gitignore，恢复后仍逐项校验。
- 550C 原稿归属 Voidpocket；开机音乐实现来自 Eileenes（提交署名 Duke）的上游 PR #8；授权交互思路致谢 6shenhonghong9/dsh-startup-screen。详细归属沿用原 CREDITS，Nexus 没有扩展这些来源的许可声明。
- 本地二维码生成库 qrcode-generator: Copyright (c) 2009 Kazuhiko Arase，MIT License。解码库 jsQR: Copyright (c) Cosmo Wolfe，Apache License 2.0。保留完整 vendor 文件及其版权头；Apache 2.0 全文单列 LICENSE-APACHE-2.0.txt。

构建脚本只生成独立派生引擎与派生 UEG 页面；命名空间、真实依赖注入、消息协议、更新归属和二维码/音乐修补的清单见 assets/550c-upstream/nexus-transforms.json。请勿直接覆盖上游原文件进行维护。

上游 CREDITS 的历史“无音频资源/3 MB”描述与当前源码及 WAV 库存在差异，按原文归档；当前实际功能、容量和证据限制以兼容报告为准。文件库存和许可证头核查不等于已完成每项外部素材来源核验。
