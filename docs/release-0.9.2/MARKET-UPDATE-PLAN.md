# v0.9.2 既有市场条目更新路线

**状态：本地准备，尚未执行市场写入。** 先通过[发布工程门禁](<RELEASE-CHECKLIST.md>)，完成最终资产公开下载和哈希验收，再更新现有条目。

## 目前的三个版本层

| 层 | 当前值 | 证据 |
| --- | --- | --- |
| GitHub 最新 Release | v0.9.1；v0.9.2 尚无 Release | [Release 列表](https://github.com/zeki520/dsh-boot-nexus/releases) |
| catalog 主分支/公开网页 | v0.6.2 固定 tarball；公开 `version:null` | [原条目](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/data/plugins/zeki520__dsh-boot-nexus.yml)、[公开 catalog](https://awesome-dsh-plugin.com/plugins.json) |
| 既有待审升级 | #21374，0.9.1，head `zeki520:patch/nexus-0.9.1` | [原 PR](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/21374) |

公开 catalog 此次响应标记 updated 2026-12-04；该条目 stars=6，starsCheckedAt 为 2026-12-06T03:47:11.621Z。版本未声明是当前已部署数据事实，并非 GitHub 没有新版本。

## 官方机制与身份依据

1. [官方贡献文档](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md)规定修改自己的 `data/plugins/<owner>__<repo>.yml`，README 为生成物。现有条目文件为 `data/plugins/zeki520__dsh-boot-nexus.yml`，无需新增条目或 npm 字段。
2. [release-manifest.mjs](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/scripts/lib/release-manifest.mjs)第 2–10 行从 entry.url 与固定 Release tarball 推导该 tag 的 package.json；第 15–20 行提取 version、`engines.dsh`（兼容 `dsh.engines.dsh`）；第 25–35 行仅使用 tarball 完全相等的缓存 manifest。**不能用整个 repo 的 latest 版本替代被选中的固定安装包。**
3. [build-site.mjs](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/scripts/build-site.mjs)按 `e.url` 查 star 与 release metadata，按同一 URL 生成 slug；GitHub repo 本身仍是 `zeki520/dsh-boot-nexus`，原 star 不是新建计数。
4. [market-data.ts](https://github.com/dsh-market/dsh-market/blob/main/src/client/market-data.ts)第 1010–1022 行使用 `favoriteUrls.has(plugin.url)`，URL 改动会使原收藏变 stale。保持 URL 原样即可继续命中同条目；不对用户收藏做重写。
5. [comments.ts](https://github.com/dsh-market/dsh-market/blob/main/src/client/comments.ts)以 repo URL 生成 slug，评论 term 为 `plugin:zeki520/dsh-boot-nexus`；Giscus 讨论仓为 `awesome-dsh-plugin/awesome-dsh-plugin`。原 URL 保留即沿用原 thread。
6. [build-site.yml](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/.github/workflows/build-site.yml)有 main push、README workflow 完成、每日 02:23 UTC 和手动构建入口；网站部署与 npm catalog 发布有不同触发条件。因此 PR 合并、网站新 JSON、npm catalog、本机缓存刷新分开验收。
7. [dsh-market UPDATE API](https://github.com/dsh-market/dsh-market/blob/main/UPDATE-API-V1.md)是本机已安装包检查/更新接口；`POST /dsh-market/api/v1/updates` 不是公共市场条目发布接口。它依赖同源浏览器会话认证，无独立发布 token。

## 三种消费者与本机实证

| 消费者 | 真实元数据入口 | 本轮证据与边界 |
| --- | --- | --- |
| 网站/完整 catalog | plugins.json 的 version/tarball/releaseManifest | 固定 tarball tag 的 package.json 经 probe-releases.mjs 提取；缓存只接受精确相同 tarball |
| 实际桌面额外市场 dshmarket 1.86.1 | 默认 https://awesome-dsh-plugin.com/plugins.json；同 URL 的 discovery-compatibility 结果 | 实装 package/客户端/服务端均已只读核对；原提示“未声明宿主要求”在此实现，最终卡片可见状态 not-run |
| 宿主原生 format-1 Discover | index.json plugins[].versions[].engines.dsh | 官方 builder 当前只收 npm；Nexus npm:null 未收录。更改 YAML 不自动进入此索引，不擅自新增 npm 发布或改变身份 |

[官方 market-index.mjs](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/scripts/lib/market-index.mjs)第 11–14 行说明 GitHub-only 缺每版 commit，第 120–123 行 noNpm 跳过，第 139–143 行只把 npmMap.enginesDsh 写入版本。synthetic parser 测试仅验证字段契约，不是 Nexus 上线传播证明。

实际安装 dshmarket@1.86.1 的 client/client.js:10287–10295 共用 hostRequirementChip：requirement 非空显示 DSH 范围，basis=undeclared 才显示“未声明宿主要求”。lib/regions.js:84 默认上述 catalog；lib/routes.js:4419–4513 的 POST /dsh-market/discovery-compatibility 优先取匹配 releaseManifest，再按固定 tarball tag 读取 manifest；lib/discovery-compatibility.js:55–58 缓存键含 URL+tarball，74–93 锁定该 tag，138–167 读顶层 engines.dsh 优先。

已实际调用这份安装包的 manifestFacts/deriveHostCompatibility，exit 0：>=0.2.2-rc.1 对 rc.0 为 incompatible，对 rc.1–rc.5/0.2.2 为 compatible，requirement 原样返回。仅为纯函数输入矩阵，未访问正式宿主页、未证明本机当前卡状态。上线后须刷新同一 dshmarket 卡验收；若用户指原生 Discover，则另外保留上游收录能力阻断。

## 保留的稳定身份与候选变更

| 字段 | 处理 | 原因 |
| --- | --- | --- |
| YAML 文件路径 | 保留 | 更新既有条目 |
| url | `https://github.com/zeki520/dsh-boot-nexus` 原样保留 | star 来源、收藏键、详情页/评论身份 |
| name / owner | `zeki520/dsh-boot-nexus` | 作者与原标识 |
| category | `ui` | 分类真实且无需迁移 |
| icon | 原 main/assets/icon/icon-256.png | 原图标身份 |
| tarball | 门禁后切到 v0.9.2 固定 tgz | 安装来源明确可回验 |
| description.en / zh | 双语更新，避免未回验数量/体积 | 当前功能与最低宿主准确 |
| version / engines | 不添加自造 YAML 字段 | 由 v0.9.2 tag manifest 派生 |

候选文件：[market-entry-candidate.yml](<market-entry-candidate.yml>)。PR 正文：[MARKET-PR-BODY.md](<MARKET-PR-BODY.md>)。0.9.2 资产不存在或未验收时禁止应用候选指针。

## 认证与权限

现有 `gh` 登录可用，账号 `zeki520`；插件仓及 `zeki520/awesome-dsh-plugin` fork 的 push/admin/maintain 为 true，上游 catalog push 为 false。只记录认证状态与权限，不输出密钥。当前 fork 已存在，无需新建 fork；复用自有 PR 的 head 分支。上游合并需维护者处理。

正式 DSH 地址的 browser lane 返回 WCU_POLICY_DENIED，市场 GUI 登录/可见卡片状态尚未核验；不从 CLI 的 GitHub 登录推导浏览器登录，也不把匿名 API 错误当成密钥缺失。

## 门禁后执行顺序

在独立 catalog 工作副本中操作，避免污染插件发布树：

```bash
gh repo clone zeki520/awesome-dsh-plugin <CATALOG_WORKTREE>
git -C <CATALOG_WORKTREE> switch patch/nexus-0.9.1
git -C <CATALOG_WORKTREE> remote add upstream https://github.com/awesome-dsh-plugin/awesome-dsh-plugin.git
git -C <CATALOG_WORKTREE> fetch upstream main
git -C <CATALOG_WORKTREE> merge --no-edit upstream/main
```

若目录、分支或 upstream 已存在，先读取其状态并复用，不能盲目重复创建。核对 head 仍为此 PR、无他人变更后，只应用候选 YAML。现有 PR 修改了 README.md、README.zh.md 和 YAML 三个文件；按贡献规范将两个生成 README 恢复到已合并 upstream/main 内容，交由上游生成流程处理：

```bash
git -C <CATALOG_WORKTREE> restore --source=upstream/main -- README.md README.zh.md
git -C <CATALOG_WORKTREE> diff --check
git -C <CATALOG_WORKTREE> diff upstream/main --stat
git -C <CATALOG_WORKTREE> add data/plugins/zeki520__dsh-boot-nexus.yml README.md README.zh.md
git -C <CATALOG_WORKTREE> commit -m 'chore: update dsh-boot-nexus catalog to 0.9.2'
git -C <CATALOG_WORKTREE> push origin HEAD:patch/nexus-0.9.1
gh pr edit 21374 --repo awesome-dsh-plugin/awesome-dsh-plugin --title '更新 dsh-boot-nexus 至 0.9.2，声明 DSH rc.1 最低版本' --body-file <PLUGIN_RELEASE_TREE>/docs/release-0.9.2/MARKET-PR-BODY.md
gh pr checks 21374 --repo awesome-dsh-plugin/awesome-dsh-plugin
```

`remote add` 与 merge 均需先观察现有状态；若 PR 已被合并/关闭、fork 分支变更、生成文件冲突或上游规范改变，重新核对后修正路线。禁止强推和删除历史。候选正文中的实际包大小/hash/独立终审结论补齐后才提交。

## 最终可见验收与 API 路径

1. GitHub：`GET /repos/zeki520/dsh-boot-nexus/releases/tags/v0.9.2` 的 tag/asset URL 对齐最终 commit 和 `SHA256SUMS-0.9.2.txt`；重新下载同字节验证。
2. 市场源：`GET /repos/awesome-dsh-plugin/awesome-dsh-plugin/contents/data/plugins/zeki520__dsh-boot-nexus.yml?ref=main` 指向 v0.9.2 tarball，名称/图标/中文简介/分类符合候选。PR API 为 `GET /repos/awesome-dsh-plugin/awesome-dsh-plugin/pulls/21374`。
3. 网站数据：[plugins.json](https://awesome-dsh-plugin.com/plugins.json)中筛选 `url === https://github.com/zeki520/dsh-boot-nexus`，期待 version=0.9.2、tarball 新 URL、releaseManifest.version=0.9.2、releaseManifest.enginesDsh 精确为 `>=0.2.2-rc.1`、releaseManifest.tarball 与 entry.tarball 完全一致。
4. 公开详情：[原详情页](https://awesome-dsh-plugin.com/p/zeki520/dsh-boot-nexus/)展示新安装命令和兼容提示；同 repo star 来源，原收藏仍命中，原 Giscus term 不变。star 数可随自然操作变动，不要求机械保持 6。
5. 本机已安装 dshmarket 1.86.1：在已登录同源会话刷新 catalog，确认原 URL 卡显示 0.9.2/DSH >=0.2.2-rc.1，截图留证；原已安装条目执行更新后查看操作终态与实际版本。原生 format-1 Discover 当前未收录 Nexus，单列上游能力缺口，不以 dshmarket 卡通过代替。
6. 本机只读路径：`GET /dsh-market/api/v1/capabilities`、`GET /dsh-market/api/v1/updates?name=dsh-boot-nexus&force=1`、`GET /dsh-market/api/v1/updates/summary`。必要的已授权更新为 `POST /dsh-market/api/v1/updates`，JSON `{"packageName":"dsh-boot-nexus"}`；跟踪返回的 operationId，不能仅凭 202 当作安装完成。使用 browser 同源会话，不导出 cookie。

## 具体阻断条件

- 任一未解 P0/P1、正式宿主/数据回滚必需证据未齐、测试仍失败、独立终审未通过：REVISION REQUIRED，停止发布。
- v0.9.2 已存在且与候选 commit/字节冲突：停止；不覆盖。
- 候选 tarball/校验文件缺失、公开资产下载失败、hash/包 manifest/媒体清单不一致：停止市场更新。
- GitHub 登录或实际 push/upload 返回错误：记录具体错误和已发生效果，禁止盲目重放。
- 上游审核未完成或部署未传播：MARKET PENDING；记录 PR/构建链接，不能声称用户可安装。
- 固定 tarball 已更新但 releaseManifest 缺失或 enginesDsh 仍 null：兼容元数据验收失败，排查构建/缓存，不改成自造版本字段。
- 正式 DSH GUI 工具仍受限：保留 not-run，独立夹具和 API 不冒充正式截图/音画证据。
