# v0.9.2 依赖、署名与素材许可证据

记录日期：2026-12-07。本专项核查依赖声明、分发许可证和选定素材追溯；不等同完整漏洞扫描或全部外部媒体认证。

## 运行时、测试与宿主依赖

[根 manifest](../../package.json) 无 dependencies/devDependencies/optionalDependencies，也无 package-lock/shrinkwrap/pnpm/yarn lock。唯一 peer 为 @deepseek-ai/schemastery ^3.18.0；精确 scoped 包的官方仓库为 deepseek-ai/deepseek-harness 的 vendor/schemastery。正式 desktop 已安装 Nexus 0.9.1 实际解析 peer 3.18.5，ASAR 提取宿主接口夹具解析 3.19.0（MIT）；createRequire(package.json anchor)+resolve 均已实证。候选源码根自身未安装 peer，独立 resolve 为 Cannot find module，不作产品漏洞。

公开数据库核验时间：2026-12-07 01:01:14 +08:00（UTC 2026-12-06T17:01:14.041Z）；基准 HEAD 5a994b0b61ae78fafc7c83dbedf6548ce7546dc9，npm 11.19.1。

| 证据 | 结果 | 解释 |
| --- | --- | --- |
| npm 官方 registry 精确 name/version/repository/dependencies/dist.integrity | @deepseek-ai/schemastery@3.19.0，exit 0 | 核实 scoped 包身份，未把未 scoped schemastery 替代本包 |
| OSV POST /v1/querybatch，npm scoped peer 3.18.5、3.19.0 | HTTP 200、exit 0；results=[{},{}] | 两个实际版本均无已收录匹配，不是零漏洞证明 |
| GitHub GET /advisories，ecosystem=npm、affects 两个精确 scoped 版本 | HTTP 200、exit 0；[]；无 Link 分页头 | 官方公共数据库有界查询，输出完整 |
| 提取宿主 peer 的两项直接依赖 | cosmokit 1.9.0、standard-schema/spec 1.1.0；OSV 各 {}，GitHub [] | 只覆盖这两个实际版本，不代表完整宿主树 |
| npm audit --json --ignore-scripts --registry=https://registry.npmjs.org | exit 1，ENOLOCK：This command requires an existing lockfile.；loadVirtual requires existing shrinkwrap file | 未形成锁定依赖图审计；没有生成 lock 或运行 npm install |
| npm ls --omit=dev --depth=0 --json | exit 1，ELSPROBLEMS，isolated peer missing | 隔离源码树缺宿主 peer；实际接口 9/9 通过，最终 CLI 另验解析 |
| test/helpers/unified-card 浏览器夹具 | private:true；React/ReactDOM 18.3.1、Playwright 1.58.2；OSV 三个精确版本各 {}；Edge 158.0.4370.61 | 根与 test 树无 package-lock/shrinkwrap；不是完整 resolved 传递树审计 |

主要证据来自 [OSV 查询 API](https://google.github.io/osv.dev/post-v1-querybatch/) 和 [GitHub 全局 Advisory API](https://docs.github.com/en/rest/security-advisories/global-advisories#list-global-security-advisories)，不以关键词搜索零结果代替请求。OSV 请求仅包含 ecosystem=npm、name=@deepseek-ai/schemastery 与两个精确版本；GitHub affects 同样用精确 scoped 身份。

截至上述日期，两库对选定版本均未返回已收录匹配公告；没有零漏洞承诺。550C 上游 manifest 为 0.5.2、dependencies:{}/optional React peer，Suite vendored 为 2.16.11；两套源码直接入包，根 npm audit 不覆盖其修改及组合行为。本专项没有新增完整 vendored 源码安全审计，也未扫描完整宿主/夹具传递树。CVE 命中或缺锁本身不定漏洞；需证明消费边界和实际影响。

## 代码许可证与上游快照

| 内容 | 原始依据 | 结果 |
| --- | --- | --- |
| Nexus | [MIT](../../LICENSE)，Copyright 2026 zeki520 | 原文保留 |
| Suite 分叉 | [manifest](../../assets/suite/package.json) 声明 2.16.11，另含历史 v2.16.17 回移 | 不声称整个分叉等于单一 tag |
| Suite MIT | [固定 v2.16.11 commit](https://github.com/LeeRolling/dsh-boot-suite/blob/baec191c80fa057cab690997e269392dc9ca841e/LICENSE) | 1066 bytes，Copyright (c) 2026 沈宏宏；已补 [Suite LICENSE](../../assets/suite/LICENSE) |
| v2.16.17 | ca350b08758ed54d46db60bdb17c515f7d8b42b9 | LICENSE 同 blob 6b48462f7a94c3d6e299b82041d2cfe03ffaee9e，逐字相等 |
| 550C 0.5.2 | df7d202f62088897f476961ef87f408fb525b1ac，[MIT](../../assets/550c-upstream/LICENSE)、[provenance](../../assets/550c-upstream/nexus-provenance.json) | 原始 86 文件保留；构建逐项校验通过 |
| qrcode-generator | [原文件头](../../assets/550c-upstream/preview/assets/qrcode-gen.js#L1)，Kazuhiko Arase 2009，MIT | 原始署名保留 |
| jsQR | [原文件头](../../assets/550c-upstream/preview/assets/jsqr.js#L1)，Cosmo Wolfe，Apache-2.0 | [Apache 全文](../../LICENSE-APACHE-2.0.txt) 随包保留 |

Suite LICENSE SHA-256：9bbdfb8e1b847a8a9f614b95110fff653733ecd1fe86d04ac8836788f71ec736；Git blob 实测精确匹配上游。根 [CREDITS](../../CREDITS.md) 保留作者、分叉、回移与媒体各自条件。

## 两项媒体的精确来源与门禁

package.files 包含 assets，以下视频实际再分发。Git blob 标识完整文件字节，不冒充 SHA-256。独立研究对本地成品和 r2 包成员分别重新散列，与源码—安装包映射一致；随后新增许可全文时，两视频与原 NOTICE 指纹保持不变。

| 素材 | 精确成品字节 | 来源与本轮验证 |
| --- | --- | --- |
| bigfish-v5-act2 | [视频](../../assets/suite/templates/bigfish-v5-act2/assets/bigfish-v5-act2.mp4)，2979842 bytes；Git blob 16d514bc3d0414acb7fcefc4390c4cfd30248068；SHA-256 2666b42dc1031b84977d7cb02b668fdb68d1e822917ee1cbd8e9d0bc8f659f72 | 与 Suite v2.16.11 相同；[原 NOTICE](../../assets/suite/templates/bigfish-v5-act2/NOTICE.md) 为 329 bytes、SHA-256 0667dd40d29b6c0f1e9afaf365c6e71f156bcf73c062e748c7859f8abc094842 |
| whale-girl-scan | [视频](../../assets/suite/templates/whale-girl-scan/assets/whale-girl-scan.mp4)，3900721 bytes；Git blob 8848daf137c2e87c258957502c74ae0d87b8a550；SHA-256 3756348dfc0fc2fa9fb138d1cc8d5f571c4b448c0c73a0cb46802d650f15a1e8 | 与 Suite v2.16.11 相同；[原 NOTICE](../../assets/suite/templates/whale-girl-scan/NOTICE.md) 为 487 bytes、SHA-256 321b08f7f73ed3add67ccd074545bea572cef9cb0d57b75a7e2d21941d420f37 |

### bigfish：具体分发范围仍待核实

[引入提交 386b38513dd8d4499eb7c7207469b3acff35ddc5](https://github.com/LeeRolling/dsh-boot-suite/commit/386b38513dd8d4499eb7c7207469b3acff35ddc5) 的 NOTICE 同时写明“由插件作者提供并授权随 dsh-boot-suite 分发”和“再分发时请保留本说明；如需商用/二次修改，请先联系作者”。第二句确实包含再分发说明；不把第一句写成对全部下游分发的全面禁止。template.license 为空，当前 Nexus 具体公开捆绑是否满足范围和进一步条件、原始提供关系仍待证。原 NOTICE 已随 r2 保留，未改写。

### whale：BSD 范围已有原文依据，精确来源链仍待证

NativeDog1 固定 commit 24c711296cb4af2618fef4f65e81346a660fc67b 的 [LICENSE](https://github.com/NativeDog1/dsh-boot-animation/blob/24c711296cb4af2618fef4f65e81346a660fc67b/LICENSE) 为 BSD-3-Clause，blob 42e61dc0151ad38253be77d731771ccc1d1d9391。附注明确包括 lib/clips.data.js 内嵌片段及其 media/*.mp4 输入，与代码同条件分发，并声明获得插件作者许可。该范围在 [cd87ee8f4e1a5b51fb4b36b0115267a65a9bc71b](https://github.com/NativeDog1/dsh-boot-animation/commit/cd87ee8f4e1a5b51fb4b36b0115267a65a9bc71b) 于 2026-09-30T09:35:41Z 写明，早于 Suite 2026-10-24 引入。

BSD 主条款支持有条件的一般再分发及修改，没有逐个点名下游 Nexus 的要求；若指定成品是覆盖素材的有效派生并满足条件，该范围有正面依据。因此不再笼统记为“缺分发许可”，也不因编码/分辨率/字节不同就否定 BSD 的适用可能。源码须保留版权、条件与免责声明，二进制须在随附文档/材料重现；不得擅作作者背书，根 MIT 不替代这些义务。

[压缩提交 89728611c68a2f6fa1587e3a2072e0ad2cdb6525](https://github.com/NativeDog1/dsh-boot-animation/commit/89728611c68a2f6fa1587e3a2072e0ad2cdb6525) 的 clips.meta 补丁给出当前输入 1856280 bytes、Git blob e60b15a7d1d54f94e51fbdb805fa7c91444d9a72、SHA 前缀 beabf5956e0b467e，与 NOTICE 所述完整输入 SHA-256 BEABF5956E0B467E9F06F467B3F5B7A682ABB6555C1B16AEE1C27F7E5B334A58 的前 16 位相符。完整 64 位未独立复核。Suite [引入 d6522567cf0cbe072ac34130a9dfc480ba557afb](https://github.com/LeeRolling/dsh-boot-suite/commit/d6522567cf0cbe072ac34130a9dfc480ba557afb) 有 BSD/来源声明，但尚未建立该输入到指定 2560×1440、3900721 bytes 成品的精确变换及原始提供关系。公开 4K PR 线索不替代指定 2K 链。

### N092-P2-08：已实证缺失的随包全文与本轮修补

独立 r2 包检查遍历 462 个 regular 成员，完整读取 269 个文本、代码、文档及内存解压后的嵌套 gzip；193 个音视频/图片/图标/字体二进制按扩展名跳过。将空白归一后，NativeDog 贡献者版权、三 BSD 条件开头、免责声明首尾共 6 个标准标记均为 0。原 NOTICE 仅有来源、输入散列声明和 BSD 名称；文档摘要、上游链接、根 MIT/Apache 全文均未提供该 BSD 全文。本结论限于所查文本材料，不裁定非标准译文或全部二进制元数据。

已仅新增 [UPSTREAM-LICENSE.NativeDog1.txt](../../assets/suite/templates/whale-girl-scan/UPSTREAM-LICENSE.NativeDog1.txt) 及[根 CREDITS:7](../../CREDITS.md#L7) 的最小固定来源引用，原 NOTICE、媒体与业务代码不变。全文为 1851 bytes，SHA-256 330e0020133703d282220551e8d831c7efb8f09fe8f9c6cff942d098b1185072，Git blob 42e61dc0151ad38253be77d731771ccc1d1d9391，逐字匹配上述固定上游；本地已核验全文/6 标记。源码补件完成，**r3 prepack pending**，最终包须确认该全文、版权、三条件、免责声明和 CREDITS 引用完整收录，并重新实装。r2 的缺失证据不由源码补件追溯改写。

| 发布子门禁 | 当前状态 |
| --- | --- |
| whale 媒体 BSD 的一般范围 | 有固定原文与早于 Suite 引入的历史依据，无须另行点名 Nexus |
| whale 指定 2K 成品/原始来源 | 完整输入 SHA、精确变换和原始提供关系仍待证 |
| BSD 全文随最终包 | 工程 P2 N092-P2-08：r2 已实证缺失，源码已补；r3 收录/实装 pending |
| bigfish 的 Nexus 具体分发范围 | 结合 NOTICE 的再分发及商用/二改条件，仍待补具体依据 |
| 公开再分发总门禁 | OPEN，正式 tag/Release/市场指针未执行 |

N092-P2-08 是包内实际全文缺项，单列工程问题；其基线已有/本轮引入分类尚待核实，不把全部媒体来源门禁计作代码 bug。代码测试和 r2 安装记录按各自时点保留，文本补件没有虚构重跑。未联系他人、臆造版权人、改原 NOTICE、删素材或改功能。

## 覆盖边界

文件库存和选定许可核查不等于全部视频、图片、背景、音乐、语音来源认证。550C 原 CREDITS 的“无音频资源”与当前 WAV 库有差异，原文归档、根 CREDITS 说明，历史描述不覆盖实际事实。
