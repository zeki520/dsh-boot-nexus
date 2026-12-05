# 来源与署名

Nexus 集成编排由 zeki520 维护。原引擎作者、资源与许可证分别保留；适配并不改变原作者归属。

- Animation: [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation)，沿用 Nexus 0.6.2 已验证的活跃 Turn 屏保保护。
- Suite: [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite)，沿用 0.6.2 已回移的 v2.16.17 确认键与黑幕命中补丁，完整原引擎与资源位于 assets/suite。
- 550C: [yannicksong0106/dsh-550c-boot](https://github.com/yannicksong0106/dsh-550c-boot)，版本 0.5.2，提交 df7d202f62088897f476961ef87f408fb525b1ac。MIT License，Copyright (c) 2026 Ziyang Song。工作区中的 86 份上游跟踪文件完整保存在 assets/550c-upstream，逐文件 SHA-256、字节数与来源见 nexus-provenance.json；原 LICENSE、CREDITS、README、CHANGELOG 与文档均保留。安装包另带全部 86 份原始字节的确定性 assets/550c-source.json.gz，供 build 恢复 npm 固定过滤的两个 .gitignore，恢复后仍逐项校验。
- 550C 原稿归属 Voidpocket；开机音乐实现来自 Eileenes（提交署名 Duke）的上游 PR #8；授权交互思路致谢 6shenhonghong9/dsh-startup-screen。详细归属沿用原 CREDITS，Nexus 没有扩展这些来源的许可声明。
- 本地二维码生成库 qrcode-generator: Copyright (c) 2009 Kazuhiko Arase，MIT License。解码库 jsQR: Copyright (c) Cosmo Wolfe，Apache License 2.0。保留完整 vendor 文件及其版权头；Apache 2.0 全文单列 LICENSE-APACHE-2.0.txt。

构建脚本只生成独立派生引擎与派生 UEG 页面；命名空间、真实依赖注入、消息协议、更新归属和二维码/音乐修补的清单见 assets/550c-upstream/nexus-transforms.json。请勿直接覆盖上游原文件进行维护。

上游 CREDITS 的历史“无音频资源/3 MB”描述与当前源码及 WAV 库存在差异，按原文归档；当前实际功能、容量和证据限制以兼容报告为准。文件库存和许可证头核查不等于已完成每项外部素材来源核验。
